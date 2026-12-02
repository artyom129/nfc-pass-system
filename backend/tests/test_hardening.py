from tests.conftest import ADMIN, GUARD


def test_security_headers(client):
    r = client.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["cache-control"] == "no-store"
    assert "default-src 'none'" in r.headers["content-security-policy"]
    assert "server" not in r.headers


def test_large_body_rejected(client):
    r = client.post("/users", content=b'{"name":"' + b"a" * 100_000 + b'"}', headers={**ADMIN, "Content-Type": "application/json"})
    assert r.status_code == 413


def test_cors_allows_only_known_origin_and_methods(client):
    pre = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type"}
    ok = client.options("/scan", headers={"Origin": "http://localhost:3000", **pre})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    evil = client.options("/scan", headers={"Origin": "https://evil.example", **pre})
    assert "access-control-allow-origin" not in evil.headers
    delete = client.options("/scan", headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "DELETE"})
    assert delete.status_code == 400


def test_reader_id_must_be_plain(client):
    for bad in ["+SUM(1+1)", "=cmd", " ", "-gate", "gate\x00", "<script>"]:
        r = client.post("/scan", json={"uid": "04A1B2C3", "reader_id": bad}, headers=GUARD)
        assert r.status_code == 422, bad
    for good in ["gate-1", "Main gate", "Библиотека 2", "lib.east_1"]:
        assert client.post("/scan", json={"uid": "04A1B2C3", "reader_id": good}, headers=GUARD).status_code == 200


def test_names_reject_control_and_bidi_characters(client):
    for bad in ["Evil‮Name", "a\x07b", "   "]:
        assert client.post("/users", json={"name": bad, "role": "student"}, headers=ADMIN).status_code == 422
    r = client.post("/users", json={"name": "  Ann  ", "role": "student"}, headers=ADMIN)
    assert r.status_code == 201 and r.json()["name"] == "Ann"


def test_huge_ids_are_422_not_500(client):
    assert client.post("/cards", json={"uid": "04A1B2C3", "user_id": 2**63}, headers=ADMIN).status_code == 422
    assert client.patch(f"/cards/{2**63}", json={"status": "blocked"}, headers=ADMIN).status_code == 422


def test_unknown_fields_rejected(client):
    r = client.post("/users", json={"name": "A", "role": "student", "is_superuser": True}, headers=ADMIN)
    assert r.status_code == 422


def test_scan_rate_limited_per_user(client, monkeypatch):
    from app.routers import scan

    monkeypatch.setattr(scan, "_scan_limiter", scan.RateLimiter(max_hits=3, window_seconds=60))
    codes = [client.post("/scan", json={"uid": "04A1B2C3", "reader_id": "g1"}, headers=GUARD).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]
    assert client.post("/scan", json={"uid": "04A1B2C3", "reader_id": "g1"}, headers=ADMIN).status_code == 200


def test_rate_limiter_forgets_stale_keys():
    from app.ratelimit import RateLimiter

    lim = RateLimiter(max_hits=1, window_seconds=60, max_keys=100)
    for i in range(1000):
        lim.check(f"k{i}")
    assert len(lim._hits) <= 100
