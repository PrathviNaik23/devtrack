import os

# Configure an isolated, fast test environment before the app imports settings.
os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-pytest-only"
os.environ["BCRYPT_ROUNDS"] = "4"
os.environ["AUTO_CREATE_TABLES"] = "false"

from datetime import date, timedelta
from typing import Optional

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.session import Base, get_db, engine as app_engine  # noqa: F401
from app.main import app
from app import models  # noqa: F401

TEST_PASSWORD = "Password123!"
DEFAULT_START = (date.today() - timedelta(days=10)).isoformat()
DEFAULT_END = (date.today() + timedelta(days=30)).isoformat()


@pytest.fixture()
def db_session_factory():
    test_engine = __import__("sqlalchemy").create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(test_engine, "connect")
    def _enable_foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=test_engine)
    TestingSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    yield TestingSession
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture()
def client(db_session_factory):
    TestingSession = db_session_factory

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Reusable helpers. Tests call these directly to keep each scenario readable.
# ---------------------------------------------------------------------------

def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def register_workspace(
    client: TestClient,
    email: str = "admin@acme.io",
    full_name: str = "Ada Admin",
    organization_name: str = "Acme Labs",
    password: str = TEST_PASSWORD,
) -> dict:
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
            "organization_name": organization_name,
        },
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return {
        "token": data["access_token"],
        "headers": bearer(data["access_token"]),
        "user": data["user"],
    }


def add_member(
    client: TestClient,
    admin_headers: dict,
    email: str,
    *,
    role: str = "developer",
    full_name: Optional[str] = None,
    password: str = TEST_PASSWORD,
    job_title: Optional[str] = None,
) -> dict:
    payload = {
        "full_name": full_name or email.split("@")[0].replace(".", " ").title(),
        "email": email,
        "password": password,
        "role": role,
    }
    if job_title is not None:
        payload["job_title"] = job_title
    response = client.post("/api/team/members", json=payload, headers=admin_headers)
    assert response.status_code == 201, response.text
    return response.json()


def login(client: TestClient, email: str, password: str = TEST_PASSWORD) -> dict:
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    data = response.json()
    return {"token": data["access_token"], "headers": bearer(data["access_token"]), "user": data["user"]}


def create_project(
    client: TestClient,
    headers: dict,
    *,
    key: str = "TST",
    name: str = "Test Project",
    member_ids: Optional[list] = None,
    **overrides,
) -> dict:
    payload = {
        "name": name,
        "key": key,
        "description": "A project created by the test suite.",
        "status": "active",
        "start_date": DEFAULT_START,
        "end_date": DEFAULT_END,
        "member_ids": member_ids or [],
    }
    payload.update(overrides)
    response = client.post("/api/projects", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def create_issue(
    client: TestClient,
    headers: dict,
    project_id: int,
    *,
    title: str = "A test issue",
    **overrides,
) -> dict:
    payload = {
        "title": title,
        "description": "Issue created by the test suite.",
        "type": "bug",
        "priority": "medium",
        "status": "todo",
        "project_id": project_id,
    }
    payload.update(overrides)
    response = client.post("/api/issues", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def create_sprint(
    client: TestClient,
    headers: dict,
    project_id: int,
    *,
    name: str = "Sprint 1",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    goal: str = "Deliver the test increment.",
) -> dict:
    payload = {
        "project_id": project_id,
        "name": name,
        "goal": goal,
        "start_date": start_date or DEFAULT_START,
        "end_date": end_date or DEFAULT_END,
    }
    response = client.post("/api/sprints", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()
