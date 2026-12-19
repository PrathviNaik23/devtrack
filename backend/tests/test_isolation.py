from tests.conftest import add_member, create_issue, create_project, create_sprint, register_workspace


def test_organizations_are_fully_isolated(client):
    org_a = register_workspace(client, email="admin@alpha.io", full_name="Alpha Admin", organization_name="Alpha Org")
    org_b = register_workspace(client, email="admin@beta.io", full_name="Beta Admin", organization_name="Beta Org")

    a_dev = add_member(client, org_a["headers"], "dev@alpha.io", full_name="Alpha Dev")
    project_a = create_project(client, org_a["headers"], key="ALP", name="Alpha Secret", member_ids=[a_dev["user_id"]])
    issue_a = create_issue(client, org_a["headers"], project_a["id"], title="Alpha confidential issue", assignee_id=a_dev["user_id"])
    sprint_a = create_sprint(client, org_a["headers"], project_a["id"], name="Alpha Sprint")
    client.post(f"/api/sprints/{sprint_a['id']}/issues", json={"issue_ids": [issue_a["id"]]}, headers=org_a["headers"])

    project_b = create_project(client, org_b["headers"], key="BET", name="Beta Project")
    issue_b = create_issue(client, org_b["headers"], project_b["id"], title="Beta public issue")
    sprint_b = create_sprint(client, org_b["headers"], project_b["id"], name="Beta Sprint")
    b = org_b["headers"]

    # Direct access by id returns 404, never another organization's data.
    for path in [
        f"/api/projects/{project_a['id']}",
        f"/api/issues/{issue_a['id']}",
        f"/api/sprints/{sprint_a['id']}",
        f"/api/team/members/{a_dev['id']}/tasks",
    ]:
        assert client.get(path, headers=b).status_code == 404, path
    assert client.patch(f"/api/projects/{project_a['id']}", json={"name": "Stolen"}, headers=b).status_code == 404
    assert client.delete(f"/api/projects/{project_a['id']}", headers=b).status_code == 404
    assert client.patch(f"/api/issues/{issue_a['id']}", json={"title": "Stolen issue"}, headers=b).status_code == 404
    assert client.delete(f"/api/issues/{issue_a['id']}", headers=b).status_code == 404
    assert client.patch(f"/api/sprints/{sprint_a['id']}", json={"goal": "Stolen"}, headers=b).status_code == 404
    assert client.post(f"/api/sprints/{sprint_a['id']}/start", headers=b).status_code == 404
    assert client.post(f"/api/sprints/{sprint_a['id']}/complete", headers=b).status_code == 404
    assert client.delete(f"/api/sprints/{sprint_a['id']}", headers=b).status_code == 404
    assert client.post(f"/api/sprints/{sprint_a['id']}/issues", json={"issue_ids": [issue_b["id"]]}, headers=b).status_code == 404
    assert client.patch(f"/api/team/members/{a_dev['id']}", json={"role": "admin"}, headers=b).status_code == 404
    assert client.delete(f"/api/team/members/{a_dev['id']}", headers=b).status_code == 404

    # Lists only contain the caller's records.
    projects_b = client.get("/api/projects", headers=b).json()
    assert projects_b["total"] == 1 and projects_b["items"][0]["id"] == project_b["id"]
    issues_b = client.get("/api/issues", headers=b).json()
    assert issues_b["total"] == 1 and issues_b["items"][0]["id"] == issue_b["id"]
    sprints_b = client.get("/api/sprints", headers=b).json()
    assert sprints_b["total"] == 1 and sprints_b["items"][0]["id"] == sprint_b["id"]
    # A filter pointing at another organization's project simply returns no rows.
    assert client.get(f"/api/issues?project_id={project_a['id']}", headers=b).json()["total"] == 0
    assert client.get(f"/api/sprints?project_id={project_a['id']}", headers=b).json()["total"] == 0

    team_b = client.get("/api/team/members", headers=b).json()
    assert [member["email"] for member in team_b] == ["admin@beta.io"]
    assert client.get(f"/api/team/members/{a_dev['id']}/tasks", headers=b).status_code == 404

    # Cross-organization references are rejected on writes.
    assert client.post("/api/issues", json={"title": "Into alpha", "project_id": project_a["id"]}, headers=b).status_code == 404
    assert client.post(
        "/api/issues",
        json={"title": "Assign alpha dev", "project_id": project_b["id"], "assignee_id": a_dev["user_id"]},
        headers=b,
    ).status_code == 400
    assert client.post(
        "/api/projects", json={"name": "Cross member", "key": "CRS", "member_ids": [a_dev["user_id"]]}, headers=b
    ).status_code == 400
    assert client.post(
        f"/api/sprints/{sprint_b['id']}/issues", json={"issue_ids": [issue_a["id"]]}, headers=b
    ).status_code == 404
    assert client.delete(f"/api/sprints/{sprint_b['id']}/issues/{issue_a['id']}", headers=b).status_code == 404

    # Analytics and activity are scoped to the caller's organization.
    overview_b = client.get("/api/analytics/overview", headers=b).json()
    assert overview_b["summary"]["total_projects"] == 1
    assert overview_b["summary"]["total_tasks"] == 1
    assert overview_b["summary"]["team_members"] == 1
    assert [item["key"] for item in overview_b["project_progress"]] == ["BET"]
    assert all("Alpha" not in activity["message"] for activity in overview_b["recent_activities"])
    assert client.get(f"/api/analytics/overview?project_id={project_a['id']}", headers=b).status_code == 404

    activities_b = client.get(f"/api/activities?project_id={project_a['id']}", headers=b).json()
    assert activities_b["total"] == 0
    all_activities_b = client.get("/api/activities?page_size=100", headers=b).json()
    assert all("ALP" not in item["message"] and "Alpha" not in item["message"] for item in all_activities_b["items"])

    # The alpha admin still sees their own intact data.
    assert client.get(f"/api/projects/{project_a['id']}", headers=org_a["headers"]).status_code == 200
    assert client.get(f"/api/issues/{issue_a['id']}", headers=org_a["headers"]).json()["title"] == "Alpha confidential issue"


def test_activity_actor_filter_is_org_scoped(client):
    org_a = register_workspace(client, email="a@alpha.io", full_name="A Admin", organization_name="Alpha")
    org_b = register_workspace(client, email="b@beta.io", full_name="B Admin", organization_name="Beta")
    a_dev = add_member(client, org_a["headers"], "dev@alpha.io")
    create_project(client, org_a["headers"], key="ALP", name="Alpha")
    create_project(client, org_b["headers"], key="BET", name="Beta")

    # Filtering by another organization's actor never leaks Alpha's activity.
    response = client.get(f"/api/activities?actor_id={a_dev['user_id']}", headers=org_b["headers"])
    assert response.status_code == 200
    assert response.json()["total"] == 0

    noun = client.get("/api/activities?action=project_created", headers=org_b["headers"]).json()
    assert noun["total"] == 1
    assert "BET" in noun["items"][0]["message"]
