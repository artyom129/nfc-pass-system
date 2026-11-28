from tests.conftest import ADMIN, GUARD


def _events(client):
    return client.get("/events", headers=ADMIN).json()["items"]


def _scan(client, body):
    return client.post("/scan", json=body, headers=GUARD)


def test_scan_active_card_allows(client, card):
    r = _scan(client, {"uid": "04:A1:B2:C3", "reader_id": "gate-1"})
    assert r.status_code == 200
    body = r.json()
    assert body["decision"] == "allow"
    assert body["reason"] == "ok"
    assert body["card_id"] == card["id"]
    assert body["user_name"] == "Ivan"

    [event] = _events(client)
    assert event["id"] == body["event_id"]
    assert event["decision"] == "allow"
    assert event["reader_id"] == "gate-1"


def test_scan_unknown_card_denies_and_logs(client):
    r = _scan(client, {"uid": "DEADBEEF", "reader_id": "gate-1"})
    assert r.status_code == 200
    body = r.json()
    assert body == {
        "decision": "deny",
        "reason": "unknown_card",
        "event_id": body["event_id"],
        "card_id": None,
        "user_name": None,
    }

    [event] = _events(client)
    assert event["card_id"] is None
    assert event["uid"] == "DEADBEEF"
    assert event["reason"] == "unknown_card"


def test_scan_blocked_card_denies(client, card):
    client.patch(f"/cards/{card['id']}", json={"status": "blocked"}, headers=ADMIN)
    body = _scan(client, {"uid": "04A1B2C3", "reader_id": "gate-2"}).json()
    assert body["decision"] == "deny"
    assert body["reason"] == "blocked"
    assert _events(client)[0]["reason"] == "blocked"


def test_scan_validates_input(client):
    assert _scan(client, {"uid": "nope", "reader_id": "gate-1"}).status_code == 422
    assert _scan(client, {"uid": "04A1B2C3", "reader_id": ""}).status_code == 422
    assert _events(client) == []


def test_scan_requires_sign_in(client, card):
    r = client.post("/scan", json={"uid": "04A1B2C3", "reader_id": "gate-1"})
    assert r.status_code == 401
    assert _events(client) == []
