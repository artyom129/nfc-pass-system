import pytest

from app.security import create_token, hash_password, read_token, verify_password
from tests.conftest import ADMIN, GUARD


def test_login_returns_token_that_works(client):
    r = client.post("/auth/login", json={"login": "Admin", "password": "admin-pass", "session": "bearer"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"] == {"id": 1, "name": "Admin", "role": "admin", "login": "admin"}
    assert "password_hash" not in body["user"]

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {body['token']}"})
    assert me.status_code == 200
    assert me.json()["role"] == "admin"


@pytest.mark.parametrize(
    "login,password",
    [("admin", "wrong-pass"), ("nobody", "admin-pass"), ("guard", "admin-pass")],
)
def test_login_rejects_bad_credentials(client, login, password):
    r = client.post("/auth/login", json={"login": login, "password": password})
    assert r.status_code == 401
    assert r.json()["detail"] == "wrong login or password"


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Bearer garbage"},
        {"Authorization": "Bearer " + create_token(1)[0][:-2] + "xx"},  # tampered signature
        {"Authorization": "Bearer " + create_token(1, ttl_seconds=-1)[0]},  # expired
        {"Authorization": "Bearer " + create_token(999)[0]},  # user no longer exists
        {"X-Role": "admin"},  # the old demo header no longer grants anything
    ],
)
def test_protected_endpoints_need_a_valid_session(client, headers):
    assert client.get("/auth/me", headers=headers).status_code == 401
    assert client.get("/cards", headers=headers).status_code == 401
    assert client.post("/scan", json={"uid": "04A1B2C3", "reader_id": "g"}, headers=headers).status_code == 401


def test_guard_cannot_manage_people_or_cards(client):
    assert client.get("/users", headers=GUARD).status_code == 403
    assert client.get("/cards", headers=GUARD).status_code == 403
    assert client.post("/users", json={"name": "X", "role": "student"}, headers=GUARD).status_code == 403


def test_student_with_login_is_rejected(client):
    r = client.post(
        "/users",
        json={"name": "S", "role": "student", "login": "stud", "password": "12345678"},
        headers=ADMIN,
    )
    assert r.status_code == 422


def test_login_and_password_go_together(client):
    r = client.post("/users", json={"name": "G", "role": "guard", "login": "g2"}, headers=ADMIN)
    assert r.status_code == 422


def test_admin_creates_guard_who_can_sign_in(client):
    r = client.post(
        "/users",
        json={"name": "New Guard", "role": "guard", "login": "Night.Guard", "password": "s3cret-pass"},
        headers=ADMIN,
    )
    assert r.status_code == 201
    assert r.json()["login"] == "night.guard"

    login = client.post("/auth/login", json={"login": "night.guard", "password": "s3cret-pass", "session": "bearer"})
    assert login.status_code == 200
    token = login.json()["token"]
    assert client.get("/events", headers={"Authorization": f"Bearer {token}"}).status_code == 200


def test_duplicate_login_conflicts(client):
    body = {"name": "G", "role": "guard", "login": "guard", "password": "12345678"}
    assert client.post("/users", json=body, headers=ADMIN).status_code == 409


def test_login_rate_limited_per_ip(client):
    # Different (unknown) logins, so only the per-IP limit can trigger: 11th attempt is blocked.
    statuses = [
        client.post("/auth/login", json={"login": f"nobody{i}", "password": "nope"}).status_code
        for i in range(11)
    ]
    assert statuses[:10] == [401] * 10
    assert statuses[10] == 429
    # A blocked client cannot sneak in even with the right password.
    assert client.post("/auth/login", json={"login": "admin", "password": "admin-pass"}).status_code == 429


def test_account_locked_after_failed_attempts(client):
    # Failures count per account, whatever IP they come from.
    for _ in range(5):
        assert client.post("/auth/login", json={"login": "admin", "password": "nope"}).status_code == 401
    r = client.post("/auth/login", json={"login": "ADMIN", "password": "admin-pass"})
    assert r.status_code == 429 and "retry-after" in r.headers
    # Other accounts are unaffected.
    assert client.post("/auth/login", json={"login": "guard", "password": "guard-pass"}).status_code == 200


def test_successful_login_clears_the_limiters(client):
    for _ in range(4):
        client.post("/auth/login", json={"login": "admin", "password": "nope"})
    assert client.post("/auth/login", json={"login": "admin", "password": "admin-pass"}).status_code == 200
    for _ in range(4):
        assert client.post("/auth/login", json={"login": "admin", "password": "nope"}).status_code == 401


def test_logout_revokes_tokens(client):
    token = client.post("/auth/login", json={"login": "guard", "password": "guard-pass", "session": "bearer"}).json()["token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/auth/me", headers=headers).status_code == 200
    assert client.post("/auth/logout", headers=headers).status_code == 204
    assert client.get("/auth/me", headers=headers).status_code == 401
    assert client.get("/events", headers=GUARD).status_code == 401  # every session of that user
    # Signing in again works.
    assert client.post("/auth/login", json={"login": "guard", "password": "guard-pass"}).status_code == 200


def test_change_password(client):
    token = client.post("/auth/login", json={"login": "guard", "password": "guard-pass", "session": "bearer"}).json()["token"]
    old = {"Authorization": f"Bearer {token}"}
    bad = client.post("/auth/password", json={"current_password": "wrong", "new_password": "new-pass-123"}, headers=old)
    assert bad.status_code == 400
    r = client.post("/auth/password", json={"current_password": "guard-pass", "new_password": "new-pass-123"}, headers=old)
    assert r.status_code == 200
    assert client.get("/auth/me", headers=old).status_code == 401  # old session revoked
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {r.json()['token']}"}).status_code == 200
    assert client.post("/auth/login", json={"login": "guard", "password": "guard-pass"}).status_code == 401
    assert client.post("/auth/login", json={"login": "guard", "password": "new-pass-123"}).status_code == 200


def test_password_equal_to_login_is_rejected(client):
    body = {"name": "G", "role": "guard", "login": "longlogin", "password": "LongLogin"}
    assert client.post("/users", json=body, headers=ADMIN).status_code == 422


def test_validation_errors_do_not_echo_passwords(client):
    r = client.post("/users", json={"name": "G", "role": "guard", "login": "x1x", "password": "secret-pw-1", "extra": 1},
                    headers=ADMIN)
    assert r.status_code == 422
    assert "secret-pw-1" not in r.text


def test_password_hashing_roundtrip():
    stored = hash_password("correct horse")
    assert stored.startswith("scrypt$")
    assert verify_password("correct horse", stored)
    assert not verify_password("wrong horse", stored)
    assert not verify_password("anything", None)
    assert not verify_password("anything", "not-a-hash")
    assert hash_password("same") != hash_password("same")  # random salt


def test_token_roundtrip():
    token, _ = create_token(42, version=3)
    claims = read_token(token)
    assert claims is not None and claims.user_id == 42 and claims.version == 3
    assert read_token(token + "x") is None
    assert read_token("no-dot") is None
    assert read_token("a" * 2000) is None
    assert read_token(create_token(42, ttl_seconds=-1)[0]) is None  # expired


def test_tampered_password_hash_params_are_refused():
    salt_and_hash = hash_password("x").split("$", 4)[4]
    assert not verify_password("x", f"scrypt${2**30}$8$1${salt_and_hash}")
