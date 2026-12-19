from tests.conftest import TEST_PASSWORD, bearer, login, register_workspace


def test_register_login_and_me(client):
    registered = register_workspace(client, email="Owner@Acme.io", full_name="Ada Lovelace", organization_name="Analytical Engines")
    assert registered["token"]
    assert registered["user"]["email"] == "owner@acme.io"
    assert registered["user"]["role"] == "admin"
    assert registered["user"]["organization"]["name"] == "Analytical Engines"
    assert "hashed_password" not in registered["user"]

    me = client.get("/api/auth/me", headers=registered["headers"])
    assert me.status_code == 200
    assert me.json()["email"] == "owner@acme.io"
    assert me.json()["organization"]["name"] == "Analytical Engines"

    profile = client.get("/api/users/me", headers=registered["headers"])
    assert profile.status_code == 200
    assert profile.json()["id"] == registered["user"]["id"]

    logged_in = login(client, "OWNER@acme.io")
    assert logged_in["user"]["id"] == registered["user"]["id"]


def test_register_defaults_workspace_name(client):
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Grace Hopper", "email": "grace@navy.io", "password": TEST_PASSWORD},
    )
    assert response.status_code == 201
    assert "Workspace" in response.json()["user"]["organization"]["name"]
    assert response.json()["user"]["job_title"] == "Workspace Admin"


def test_duplicate_email_is_rejected(client):
    register_workspace(client, email="dupe@acme.io")
    response = client.post(
        "/api/auth/register",
        json={"full_name": "Another Person", "email": "DUPE@acme.io", "password": TEST_PASSWORD},
    )
    assert response.status_code == 409
    assert response.json()["error_code"] == "conflict"


def test_wrong_password_and_unknown_email_return_401(client):
    register_workspace(client, email="user@acme.io")
    wrong = client.post("/api/auth/login", json={"email": "user@acme.io", "password": "WrongPass123!"})
    assert wrong.status_code == 401
    assert wrong.json()["detail"] == "Incorrect email or password."

    unknown = client.post("/api/auth/login", json={"email": "nobody@acme.io", "password": TEST_PASSWORD})
    assert unknown.status_code == 401


def test_protected_routes_require_valid_token(client):
    missing = client.get("/api/projects")
    assert missing.status_code == 401
    assert missing.json()["detail"] == "Authentication is required."

    invalid = client.get("/api/projects", headers=bearer("not-a-real-token"))
    assert invalid.status_code == 401
    assert invalid.json()["error_code"] == "unauthorized"

    wrong_scheme = client.get("/api/projects", headers={"Authorization": "Basic abc"})
    assert wrong_scheme.status_code == 401


def test_register_validation_errors(client):
    short_password = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": "short@acme.io", "password": "123"},
    )
    assert short_password.status_code == 422
    assert short_password.json()["error_code"] == "validation_error"
    assert any(err["field"] == "password" for err in short_password.json()["errors"])

    invalid_email = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": "not-an-email", "password": TEST_PASSWORD},
    )
    assert invalid_email.status_code == 422

    short_name = client.post(
        "/api/auth/register",
        json={"full_name": "A", "email": "a@acme.io", "password": TEST_PASSWORD},
    )
    assert short_name.status_code == 422

    empty_login = client.post("/api/auth/login", json={"email": "a@acme.io", "password": ""})
    assert empty_login.status_code == 422
