from datetime import datetime, timedelta, timezone

import pytest

from tests.conftest import ADMIN, GUARD


def _scan(client, reader_id: str, uid: str = "04A1B2C3"):
    assert client.post("/scan", json={"uid": uid, "reader_id": reader_id}, headers=GUARD).status_code == 200


def test_events_need_sign_in(client):
    assert client.get("/events").status_code == 401
    assert client.get("/events/export.csv").status_code == 401


def test_export_csv_respects_filters(client, card):
    _scan(client, "gate-1")
    _scan(client, "gate-2", uid="DEADBEEF")

    r = client.get("/events/export.csv", headers=GUARD)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    lines = r.content.decode("utf-8-sig").strip().splitlines()
    assert lines[0] == "time_utc,gate,uid,person,decision,reason"
    assert len(lines) == 3
    assert lines[1].split(",")[1:] == ["gate-2", "DEADBEEF", "", "deny", "unknown_card"]
    assert lines[2].split(",")[1:] == ["gate-1", "04A1B2C3", "Ivan", "allow", "ok"]

    only_allowed = client.get("/events/export.csv", params={"decision": "allow"}, headers=GUARD)
    assert len(only_allowed.content.decode("utf-8-sig").strip().splitlines()) == 2


def test_export_csv_neutralizes_formula_injection(client):
    # A person's name and a guard-chosen gate are attacker-controllable; neither must
    # leave the export as a live spreadsheet formula.
    import csv as _csv
    import io as _io

    evil_name = '=cmd|"/c calc"!A1'
    r = client.post("/users", json={"name": evil_name, "role": "student"}, headers=ADMIN)
    uid = "04C5F00001"
    client.post("/cards", json={"uid": uid, "user_id": r.json()["id"]}, headers=ADMIN)
    client.post("/scan", json={"uid": uid, "reader_id": "+SUM(1+1)"}, headers=GUARD)

    rows = list(_csv.reader(_io.StringIO(client.get("/events/export.csv", headers=GUARD).content.decode("utf-8-sig"))))
    data = rows[1]  # one event
    gate, person = data[1], data[3]
    assert person == "'" + evil_name  # quote-prefixed, so Excel shows it as text
    assert gate == "'+SUM(1+1)"
    assert not person.startswith("=") and not gate.startswith(("+", "=", "-", "@"))


def test_events_available_to_guard(client):
    assert client.get("/events", headers=GUARD).status_code == 200


def test_events_filter_by_reader(client, card):
    _scan(client, "gate-1")
    _scan(client, "gate-2")
    _scan(client, "gate-1")

    page = client.get("/events", params={"reader_id": "gate-1"}, headers=ADMIN).json()
    assert page["total"] == 2
    assert {e["reader_id"] for e in page["items"]} == {"gate-1"}


def test_readers_lists_distinct_gates(client, card):
    assert client.get("/events/readers", headers=GUARD).json() == []
    for gate in ["library", "main-gate", "library"]:
        _scan(client, gate)
    assert client.get("/events/readers", headers=GUARD).json() == ["library", "main-gate"]
    assert client.get("/events/readers").status_code == 401


def test_events_filter_by_decision_and_owner_name(client, card):
    _scan(client, "gate-1")
    _scan(client, "gate-1", uid="DEADBEEF")

    allowed = client.get("/events", params={"decision": "allow"}, headers=ADMIN).json()
    assert allowed["total"] == 1
    assert allowed["items"][0]["user_name"] == "Ivan"

    denied = client.get("/events", params={"decision": "deny"}, headers=ADMIN).json()
    assert denied["total"] == 1
    assert denied["items"][0]["user_name"] is None

    assert client.get("/events", params={"decision": "maybe"}, headers=ADMIN).status_code == 422


def test_events_newest_first_and_paginated(client, card):
    for i in range(5):
        _scan(client, f"gate-{i}")

    page = client.get("/events", params={"limit": 2, "offset": 1}, headers=ADMIN).json()
    assert page["total"] == 5
    assert page["limit"] == 2 and page["offset"] == 1
    assert [e["reader_id"] for e in page["items"]] == ["gate-3", "gate-2"]


def test_events_filter_by_date(client, card):
    _scan(client, "gate-1")
    now = datetime.now(timezone.utc)

    past = (now - timedelta(days=1)).isoformat()
    future = (now + timedelta(days=1)).isoformat()

    assert client.get("/events", params={"date_from": past}, headers=ADMIN).json()["total"] == 1
    assert client.get("/events", params={"date_from": future}, headers=ADMIN).json()["total"] == 0
    assert client.get("/events", params={"date_to": past}, headers=ADMIN).json()["total"] == 0
    # A plain date is accepted as midnight.
    tomorrow = (now + timedelta(days=1)).date().isoformat()
    assert client.get("/events", params={"date_to": tomorrow}, headers=ADMIN).json()["total"] == 1


def test_events_created_at_is_timezone_aware(client, card):
    _scan(client, "gate-1")
    created = client.get("/events", headers=ADMIN).json()["items"][0]["created_at"]
    assert datetime.fromisoformat(created).tzinfo is not None


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 201}, {"offset": -1}])
def test_events_rejects_bad_pagination(client, params):
    assert client.get("/events", params=params, headers=ADMIN).status_code == 422
