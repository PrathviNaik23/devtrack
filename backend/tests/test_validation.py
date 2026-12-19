import pytest

from tests.conftest import create_issue, create_project, register_workspace


@pytest.mark.parametrize("key", ["A", "1AB", "AB!", "ABCDEFGHI", "", "   "])
def test_invalid_project_keys_are_rejected(client, key):
    admin = register_workspace(client)
    response = client.post("/api/projects", json={"name": "Valid Name", "key": key}, headers=admin["headers"])
    assert response.status_code == 422
    assert response.json()["error_code"] == "validation_error"


def test_pagination_bounds_are_validated(client):
    admin = register_workspace(client)
    for query in ["page=0", "page=-1", "page_size=0", "page_size=101", "page=abc"]:
        response = client.get(f"/api/issues?{query}", headers=admin["headers"])
        assert response.status_code == 422, query
        response = client.get(f"/api/projects?{query}", headers=admin["headers"])
        assert response.status_code == 422, query
        response = client.get(f"/api/activities?{query}", headers=admin["headers"])
        assert response.status_code == 422, query


def test_enum_and_field_validation(client):
    admin = register_workspace(client)
    project = create_project(client, admin["headers"])

    for payload in [
        {"title": "Valid title", "project_id": project["id"], "type": "story"},
        {"title": "Valid title", "project_id": project["id"], "priority": "critical"},
        {"title": "Valid title", "project_id": project["id"], "status": "blocked"},
        {"title": "x", "project_id": project["id"]},
        {"title": "Valid title", "project_id": "not-an-int"},
        {"title": "Valid title", "project_id": project["id"], "due_date": "tomorrow"},
    ]:
        response = client.post("/api/issues", json=payload, headers=admin["headers"])
        assert response.status_code == 422, payload

    bad_project_status = client.post(
        "/api/projects", json={"name": "Bad Status", "key": "BAD", "status": "archived"}, headers=admin["headers"]
    )
    assert bad_project_status.status_code == 422

    bad_member_role = client.post(
        "/api/team/members",
        json={"full_name": "Bad Role", "email": "bad@acme.io", "password": "Password123!", "role": "superuser"},
        headers=admin["headers"],
    )
    assert bad_member_role.status_code == 422

    bad_search = client.get(f"/api/issues?search={'x' * 200}", headers=admin["headers"])
    assert bad_search.status_code == 422


def test_validation_error_shape_and_unknown_route(client):
    admin = register_workspace(client)
    invalid = client.post("/api/projects", json={"name": "A", "key": "!"}, headers=admin["headers"])
    body = invalid.json()
    assert invalid.status_code == 422
    assert body["detail"].startswith("Validation failed:")
    assert body["error_code"] == "validation_error"
    assert isinstance(body["errors"], list) and len(body["errors"]) >= 2

    invalid_json = client.post(
        "/api/auth/login", content="{not valid json", headers={"Content-Type": "application/json"}
    )
    assert invalid_json.status_code == 422

    unknown = client.get("/api/does-not-exist", headers=admin["headers"])
    assert unknown.status_code == 404
    assert unknown.json()["error_code"] == "http_error"


def test_health_and_api_docs(client):
    health = client.get("/api/health")
    assert health.status_code == 200 and health.json() == {"status": "ok"}

    docs = client.get("/openapi.json")
    assert docs.status_code == 200
    schema = docs.json()
    assert schema["info"]["title"] == "DevTrack API"
    assert "/api/auth/login" in schema["paths"]
    assert "/api/analytics/overview" in schema["paths"]


def test_issue_numbering_is_sequential_per_project(client):
    admin = register_workspace(client)
    project = create_project(client, admin["headers"], key="SEQ")
    keys = [create_issue(client, admin["headers"], project["id"], title=f"Issue {index}")["key"] for index in range(3)]
    assert keys == ["SEQ-101", "SEQ-102", "SEQ-103"]
