import os

os.environ.setdefault("SECRET_KEY", "test-secret-key-that-is-long-enough-1234")  # before app modules read config

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.db import Base, get_db
from app.main import create_app
from app.models import Role, User
from app.routers.auth import _account_limiter, _login_limiter
from app.routers.scan import _scan_limiter
from app.security import create_token, hash_password

# Every test database starts with these two staff accounts, so their ids are always 1 and 2.
ADMIN_ID, GUARD_ID = 1, 2
ADMIN = {"Authorization": f"Bearer {create_token(ADMIN_ID)[0]}"}
GUARD = {"Authorization": f"Bearer {create_token(GUARD_ID)[0]}"}


@pytest.fixture
def client():
    # The limiters are process-wide globals; start each test fresh.
    for limiter in (_login_limiter, _account_limiter, _scan_limiter):
        limiter.clear()
    # Isolated in-memory database per test; never touches the real DATABASE_URL.
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    with TestSession() as db:
        db.add_all([
            User(id=ADMIN_ID, name="Admin", role=Role.admin, login="admin", password_hash=hash_password("admin-pass")),
            User(id=GUARD_ID, name="Guard", role=Role.guard, login="guard", password_hash=hash_password("guard-pass")),
        ])
        db.commit()

    def override_get_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    engine.dispose()


@pytest.fixture
def student_id(client) -> int:
    r = client.post("/users", json={"name": "Jake", "role": "student"}, headers=ADMIN)
    assert r.status_code == 201
    return r.json()["id"]


@pytest.fixture
def card(client, student_id) -> dict:
    r = client.post("/cards", json={"uid": "04A1B2C3", "user_id": student_id}, headers=ADMIN)
    assert r.status_code == 201
    return r.json()
