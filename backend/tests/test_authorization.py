from datetime import date, timedelta

from tests.conftest import add_member, bearer, create_issue, create_project, create_sprint, register_workspace


def _token(client, email: str) -> dict:
    response = client.post("/api/auth/login", json={"email": email, "password": "Password123!"})
    assert response.status_code == 200, response.text
    return bearer(response.json()["access_token"])


def _team(client):
    admin = register_workspace(client)
    add_member(client, admin["headers"], "pm@acme.io", role="project_manager", full_name="PM One")
    add_member(client, admin["headers"], "dev@acme.io", role="developer", full_name="Dev One")
    return admin, _token(client, "pm@acme.io"), _token(client, "dev@acme.io")


def test_developer_cannot_manage_projects_or_sprints(client):
    admin, pm, dev = _team(client)
    project = create_project(client, admin["headers"])
    issue = create_issue(client, admin["headers"], project["id"], title="Admin issue")
    sprint = create_sprint(client, admin["headers"], project["id"], name="Sprint 1")
    new_project = {
        "name": "Dev project", "key": "DEV", "description": "", "status": "planning",
    }
    sprint_payload = {
        "project_id": project["id"], "name": "Dev sprint", "goal": "",
        "start_date": date.today().isoformat(), "end_date": (date.today() + timedelta(days=3)).isoformat(),
    }

    # Developer is blocked from every project/sprint management action.
    assert client.post("/api/projects", json=new_project, headers=dev).status_code == 403
    assert client.patch(f"/api/projects/{project['id']}", json={"name": "Hacked"}, headers=dev).status_code == 403
    assert client.put(f"/api/projects/{project['id']}/members", json={"user_ids": []}, headers=dev).status_code == 403
    assert client.delete(f"/api/projects/{project['id']}", headers=dev).status_code == 403
    assert client.post("/api/sprints", json=sprint_payload, headers=dev).status_code == 403
    assert client.patch(f"/api/sprints/{sprint['id']}", json={"goal": "Hacked"}, headers=dev).status_code == 403
    assert client.post(f"/api/sprints/{sprint['id']}/start", headers=dev).status_code == 403
    assert client.post(f"/api/sprints/{sprint['id']}/complete", headers=dev).status_code == 403
    assert client.post(f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [issue["id"]]}, headers=dev).status_code == 403
    assert client.delete(f"/api/sprints/{sprint['id']}/issues/{issue['id']}", headers=dev).status_code == 403
    assert client.delete(f"/api/sprints/{sprint['id']}", headers=dev).status_code == 403
    # A developer can still delete an issue only if they reported it.
    assert client.delete(f"/api/issues/{issue['id']}", headers=dev).status_code == 403

    # Project manager can manage projects and sprints.
    created = client.post("/api/projects", json={**new_project, "key": "PMX"}, headers=pm)
    assert created.status_code == 201
    assert client.patch(f"/api/projects/{project['id']}", json={"name": "Renamed by PM"}, headers=pm).status_code == 200
    assert client.post("/api/sprints", json={**sprint_payload, "name": "PM sprint"}, headers=pm).status_code == 201
    assert client.post(f"/api/sprints/{sprint['id']}/start", headers=pm).status_code == 200
    assert client.patch(f"/api/sprints/{sprint['id']}", json={"goal": "Updated by PM"}, headers=pm).status_code == 200
    assert client.post(f"/api/sprints/{sprint['id']}/complete", headers=pm).status_code == 200
    # Only admins can delete projects.
    assert client.delete(f"/api/projects/{project['id']}", headers=pm).status_code == 403
    assert client.delete(f"/api/projects/{project['id']}", headers=admin["headers"]).status_code == 204


def test_developer_can_collaborate_on_issues(client):
    admin, pm, dev = _team(client)
    project = create_project(client, admin["headers"])
    created = client.post(
        "/api/issues",
        json={"title": "Developer reported bug", "type": "bug", "priority": "high", "project_id": project["id"]},
        headers=dev,
    )
    assert created.status_code == 201
    issue = created.json()
    assert issue["reporter"]["email"] == "dev@acme.io"

    moved = client.patch(f"/api/issues/{issue['id']}", json={"status": "in_progress"}, headers=dev)
    assert moved.status_code == 200 and moved.json()["status"] == "in_progress"
    # Any member can assign work to an organization member.
    assigned = client.patch(f"/api/issues/{issue['id']}", json={"assignee_id": admin["user"]["id"]}, headers=dev)
    assert assigned.status_code == 200 and assigned.json()["assignee"]["id"] == admin["user"]["id"]
    # The reporter can delete their own issue.
    assert client.delete(f"/api/issues/{issue['id']}", headers=dev).status_code == 204


def test_only_admins_manage_team_members(client):
    admin, pm, dev = _team(client)
    members = client.get("/api/team/members", headers=dev).json()
    dev_member = next(member for member in members if member["email"] == "dev@acme.io")
    new_member = {"full_name": "New Person", "email": "new@acme.io", "password": "Password123!", "role": "developer"}

    for headers in (pm, dev):
        assert client.post("/api/team/members", json=new_member, headers=headers).status_code == 403
        assert client.patch(f"/api/team/members/{dev_member['id']}", json={"role": "admin"}, headers=headers).status_code == 403
        assert client.delete(f"/api/team/members/{dev_member['id']}", headers=headers).status_code == 403

    # Admins can do all of it; the developer cannot remove the admin.
    admin_member = next(member for member in members if member["email"] == "admin@acme.io")
    assert client.patch(f"/api/team/members/{dev_member['id']}", json={"role": "project_manager"}, headers=admin["headers"]).status_code == 200
    assert client.delete(f"/api/team/members/{dev_member['id']}", headers=dev).status_code == 403
    assert client.delete(f"/api/team/members/{admin_member['id']}", headers=dev).status_code == 403


def test_unauthenticated_requests_are_rejected(client):
    for method, path in [
        ("get", "/api/projects"),
        ("post", "/api/projects"),
        ("get", "/api/issues"),
        ("get", "/api/sprints"),
        ("get", "/api/team/members"),
        ("get", "/api/analytics/overview"),
        ("get", "/api/activities"),
    ]:
        if method == "post":
            response = client.post(path, json={})
        else:
            response = client.get(path)
        assert response.status_code == 401, f"{method} {path} returned {response.status_code}"
