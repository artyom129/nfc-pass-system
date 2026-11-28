import pytest

from tests.conftest import ADMIN, GUARD


def test_create_card_normalizes_uid(client, student_id):
    r = client.post("/cards", json={"uid": "04:a1:b2:c3:d4", "user_id": student_id}, headers=ADMIN)
    assert r.status_code == 201
    body = r.json()
    assert body["uid"] == "04A1B2C3D4"
    assert body["status"] == "active"
    assert body["user_name"] == "Ivan"


@pytest.mark.parametrize("headers,status", [({}, 401), (GUARD, 403)])
def test_create_card_requires_admin(client, student_id, headers, status):
    r = client.post("/cards", json={"uid": "04A1B2C3", "user_id": student_id}, headers=headers)
    assert r.status_code == status


@pytest.mark.parametrize("uid", ["123", "ZZZZZZZZ", "04A1B2C3D4E5F6A7B8C9D0", ""])
def test_create_card_rejects_invalid_uid(client, student_id, uid):
    r = client.post("/cards", json={"uid": uid, "user_id": student_id}, headers=ADMIN)
    assert r.status_code == 422


def test_create_card_unknown_user(client):
    r = client.post("/cards", json={"uid": "04A1B2C3", "user_id": 999}, headers=ADMIN)
    assert r.status_code == 404


def test_create_card_duplicate_uid(client, card, student_id):
    r = client.post("/cards", json={"uid": "04a1b2c3", "user_id": student_id}, headers=ADMIN)
    assert r.status_code == 409


def test_list_and_block_card(client, card):
    r = client.patch(f"/cards/{card['id']}", json={"status": "blocked"}, headers=ADMIN)
    assert r.status_code == 200
    assert r.json()["status"] == "blocked"

    cards = client.get("/cards", headers=ADMIN).json()
    assert [c["status"] for c in cards] == ["blocked"]


def test_block_unknown_card(client):
    r = client.patch("/cards/42", json={"status": "blocked"}, headers=ADMIN)
    assert r.status_code == 404
