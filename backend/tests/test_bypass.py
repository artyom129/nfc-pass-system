"""Attempts to get around authentication, CSRF, throttling and the gate rules."""

from datetime import timedelta

import pytest

from app import config
from app.db import utcnow
from tests.conftest import ADMIN, GUARD


def _cookie_login(client, login="guard", password="guard-pass"):
    r = client.post("/auth/login", json={"login": login, "password": password})
    assert r.status_code == 200
    return r


# --- cookie sessions and CSRF ---------------------------------------------------------------

def test_browser_login_sets_httponly_cookie_and_hides_token(client):
    r = _cookie_login(client)
    body = r.json()
    assert "token" not in body and body["csrf_token"]
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie and "path=/" in cookie
    assert client.get("/auth/session").json()["csrf_token"] == body["csrf_token"]


def test_cookie_session_needs_csrf_token_for_writes(client):
    csrf = _cookie_login(client).json()["csrf_token"]
    scan = {"uid": "DEADBEEF", "reader_id": "gate-1"}
    assert client.get("/events").status_code == 200  # reads need no CSRF token
    assert client.post("/scan", json=scan).status_code == 403
    assert client.post("/scan", json=scan, headers={"X-CSRF-Token": "forged"}).status_code == 403
    assert client.post("/scan", json=scan, headers={"X-CSRF-Token": csrf}).status_code == 200


def test_csrf_token_of_another_session_is_refused(client):
    other = _cookie_login(client, "admin", "admin-pass").json()["csrf_token"]
    client.cookies.clear()
    _cookie_login(client)
    r = client.post("/scan", json={"uid": "DEADBEEF", "reader_id": "g"}, headers={"X-CSRF-Token": other})
    assert r.status_code == 403


def test_cookie_logout_clears_cookie_and_revokes(client):
    r = _cookie_login(client)
    stolen = client.cookies.get(config.COOKIE_NAME)
    out = client.post("/auth/logout", headers={"X-CSRF-Token": r.json()["csrf_token"]})
    assert out.status_code == 204 and 'max-age=0' in out.headers["set-cookie"].lower()
    client.cookies.clear()
    client.cookies.set(config.COOKIE_NAME, stolen)  # an attacker replays the copied cookie
    assert client.get("/auth/me").status_code == 401


@pytest.mark.parametrize(
    "headers",
    [
        {"Origin": "https://evil.example"},
        {"Origin": "null"},
        {"Sec-Fetch-Site": "cross-site"},
        {"Sec-Fetch-Site": "cross-site", "Origin": "https://evil.example"},
    ],
)
def test_cross_site_writes_are_refused_even_with_valid_auth(client, headers):
    r = client.post("/scan", json={"uid": "DEADBEEF", "reader_id": "g"}, headers={**GUARD, **headers})
    assert r.status_code == 403
    login = client.post("/auth/login", json={"login": "guard", "password": "guard-pass"}, headers=headers)
    assert login.status_code == 403  # login CSRF too


def test_own_origin_is_allowed(client):
    headers = {**GUARD, "Origin": "http://localhost:3000", "Sec-Fetch-Site": "same-site"}
    assert client.post("/scan", json={"uid": "DEADBEEF", "reader_id": "g"}, headers=headers).status_code == 200


# --- token and auth bypass attempts ---------------------------------------------------------

@pytest.mark.parametrize(
    "token",
    [
        "eyJhbGciOiJub25lIn0.eyJzdWIiOjF9.",  # alg=none style
        "e30.e30",
        "..",
        "a.b.c",
        "Bearer",
        "été.x",
    ],
)
def test_forged_tokens_are_rejected(client, token):
    raw = f"Bearer {token}".encode()  # bytes, so non-ASCII junk reaches the server as-is
    assert client.get("/auth/me", headers={"Authorization": raw}).status_code == 401
    cookie = f"{config.COOKIE_NAME}={token}".encode()
    assert client.get("/auth/me", headers={"Cookie": cookie}).status_code == 401


def test_method_override_headers_are_ignored(client):
    for h in ("X-HTTP-Method-Override", "X-Method-Override", "X-HTTP-Method"):
        r = client.get("/users", headers={**GUARD, h: "GET"})
        assert r.status_code == 403
        r = client.post("/cards", json={}, headers={h: "GET"})
        assert r.status_code == 401


@pytest.mark.parametrize("path", ["/users/", "/USERS", "/users%2f", "/./users", "//users", "/cards/../users"])
def test_path_tricks_do_not_skip_auth(client, path):
    r = client.get(path, headers=GUARD, follow_redirects=True)
    assert r.status_code in {401, 403, 404, 405}


def test_spoofed_forwarded_for_does_not_reset_throttle(client):
    codes = [
        client.post(
            "/auth/login",
            json={"login": f"x{i}", "password": "nope"},
            headers={"X-Forwarded-For": f"10.0.0.{i}", "X-Real-IP": f"10.0.1.{i}"},
        ).status_code
        for i in range(11)
    ]
    assert codes[-1] == 429


def test_unicode_lookalike_logins_share_one_lockout(client):
    for spelling in ["admin", "ADMIN", "ａｄｍｉｎ", " Admin ", "admin"]:  # fullwidth
        assert client.post("/auth/login", json={"login": spelling, "password": "nope"}).status_code == 401
    assert client.post("/auth/login", json={"login": "admin", "password": "admin-pass"}).status_code == 429


def test_role_cannot_be_raised_through_payload(client):
    r = client.post("/users", json={"name": "x", "role": "superadmin"}, headers=ADMIN)
    assert r.status_code == 422
    r = client.post("/auth/login", json={"login": "guard", "password": "guard-pass", "role": "admin", "session": "bearer"})
    token = r.json()["token"]
    assert client.get("/users", headers={"Authorization": f"Bearer {token}"}).status_code == 403


def test_demoted_user_loses_access_immediately(client):
    from app.models import Role, User

    db = next(client.app.dependency_overrides[__import__("app.db", fromlist=["get_db"]).get_db]())
    db.get(User, 1).role = Role.guard
    db.commit()
    assert client.get("/users", headers=ADMIN).status_code == 403


# --- gate rules: anti-passback and cloned cards ---------------------------------------------

def _scan(client, uid, gate):
    r = client.post("/scan", json={"uid": uid, "reader_id": gate}, headers=GUARD)
    assert r.status_code == 200
    return r.json()


def test_passback_at_same_gate_is_refused(client, card):
    assert _scan(client, card["uid"], "gate-1")["reason"] == "ok"
    again = _scan(client, card["uid"], "gate-1")
    assert again == again | {"decision": "deny", "reason": "passback"}


def test_same_card_at_two_gates_at_once_is_a_suspected_clone(client, card):
    assert _scan(client, card["uid"], "gate-1")["decision"] == "allow"
    assert _scan(client, card["uid"], "library")["reason"] == "suspect_clone"
    log = client.get("/events", headers=ADMIN).json()["items"]
    assert log[0]["reason"] == "suspect_clone"


def test_card_passes_again_after_the_window(client, card, monkeypatch):
    from app.routers import scan

    assert _scan(client, card["uid"], "gate-1")["decision"] == "allow"
    later = utcnow() + timedelta(seconds=config.CLONE_WINDOW_SECONDS + 1)
    monkeypatch.setattr(scan, "utcnow", lambda: later)
    assert _scan(client, card["uid"], "library")["reason"] == "ok"


def test_denied_attempts_do_not_extend_the_window(client, card, monkeypatch):
    from app.routers import scan

    _scan(client, card["uid"], "gate-1")
    _scan(client, card["uid"], "gate-1")  # passback, denied
    later = utcnow() + timedelta(seconds=config.PASSBACK_SECONDS + 1)
    monkeypatch.setattr(scan, "utcnow", lambda: later)
    assert _scan(client, card["uid"], "gate-1")["reason"] == "ok"


def test_checks_can_be_turned_off(client, card, monkeypatch):
    monkeypatch.setattr(config, "PASSBACK_SECONDS", 0)
    monkeypatch.setattr(config, "CLONE_WINDOW_SECONDS", 0)
    for gate in ["gate-1", "gate-1", "library"]:
        assert _scan(client, card["uid"], gate)["reason"] == "ok"
