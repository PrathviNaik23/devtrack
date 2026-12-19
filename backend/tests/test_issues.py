from datetime import date, timedelta

from tests.conftest import add_member, create_issue, create_project, register_workspace


def test_issue_create_get_update_and_activity(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    project = create_project(client, admin["headers"], key="TST")
    due = (date.today() + timedelta(days=7)).isoformat()

    issue = create_issue(
        client,
        admin["headers"],
        project["id"],
        title="Login button misaligned",
        type="bug",
        priority="high",
        assignee_id=dev["user_id"],
        due_date=due,
    )
    assert issue["key"] == "TST-101"
    assert issue["status"] == "todo"
    assert issue["reporter"]["id"] == admin["user"]["id"]
    assert issue["assignee"]["id"] == dev["user_id"]
    assert issue["project"]["key"] == "TST"
    assert issue["sprint"] is None
    assert issue["due_date"] == due
    assert issue["completed_at"] is None

    second = create_issue(client, admin["headers"], project["id"], title="Second issue")
    assert second["key"] == "TST-102"

    fetched = client.get(f"/api/issues/{issue['id']}", headers=admin["headers"])
    assert fetched.status_code == 200
    assert fetched.json()["title"] == "Login button misaligned"

    updated = client.patch(
        f"/api/issues/{issue['id']}",
        json={"title": "Login button misaligned on mobile", "priority": "urgent", "description": "New details"},
        headers=admin["headers"],
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Login button misaligned on mobile"
    assert updated.json()["priority"] == "urgent"

    done = client.patch(f"/api/issues/{issue['id']}", json={"status": "done"}, headers=admin["headers"])
    assert done.status_code == 200
    assert done.json()["status"] == "done"
    assert done.json()["completed_at"] is not None

    reopened = client.patch(f"/api/issues/{issue['id']}", json={"status": "in_progress"}, headers=admin["headers"])
    assert reopened.status_code == 200
    assert reopened.json()["completed_at"] is None

    unassigned = client.patch(f"/api/issues/{issue['id']}", json={"assignee_id": None}, headers=admin["headers"])
    assert unassigned.status_code == 200
    assert unassigned.json()["assignee"] is None

    cleared_due = client.patch(f"/api/issues/{issue['id']}", json={"due_date": None}, headers=admin["headers"])
    assert cleared_due.status_code == 200
    assert cleared_due.json()["due_date"] is None

    activities = client.get(f"/api/activities?project_id={project['id']}&page_size=100", headers=admin["headers"]).json()
    actions = [item["action"] for item in activities["items"]]
    assert "issue_created" in actions
    assert "task_assigned" in actions
    assert "issue_updated" in actions
    assert "status_changed" in actions
    status_messages = [item["message"] for item in activities["items"] if item["action"] == "status_changed"]
    assert "moved TST-101 from To Do to Done" in status_messages
    assert any("moved TST-101 from Done to In Progress" in message for message in status_messages)


def test_issue_search_filters_and_pagination(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    pm = add_member(client, admin["headers"], "pm@acme.io", role="project_manager", full_name="PM One")
    project_a = create_project(client, admin["headers"], key="AAA", name="Alpha")
    project_b = create_project(client, admin["headers"], key="BBB", name="Beta")

    login_issue = create_issue(
        client, admin["headers"], project_a["id"], title="Checkout crash on Safari", type="bug",
        priority="urgent", status="in_progress", assignee_id=dev["user_id"],
    )
    feature_issue = create_issue(
        client, admin["headers"], project_a["id"], title="Add dark mode", type="feature",
        priority="high", status="done", assignee_id=pm["user_id"],
    )
    debt_issue = create_issue(
        client, admin["headers"], project_b["id"], title="Refactor checkout retry policy", type="tech_debt",
        priority="low", status="todo",
    )

    def get(query: str):
        response = client.get(f"/api/issues?{query}", headers=admin["headers"])
        assert response.status_code == 200, response.text
        return response.json()

    assert get("")["total"] == 3
    assert [item["id"] for item in get("search=checkout")["items"]] == [debt_issue["id"], login_issue["id"]]
    assert get("search=AAA-101")["total"] == 1
    assert get("search=retry%20policy")["total"] == 1

    assert {item["id"] for item in get(f"project_id={project_b['id']}")["items"]} == {debt_issue["id"]}
    assert {item["id"] for item in get("status=done")["items"]} == {feature_issue["id"]}
    assert {item["id"] for item in get("priority=urgent")["items"]} == {login_issue["id"]}
    assert {item["id"] for item in get("type=tech_debt")["items"]} == {debt_issue["id"]}
    assert {item["id"] for item in get(f"assignee_id={dev['user_id']}")["items"]} == {login_issue["id"]}
    assert {item["id"] for item in get("unassigned=true")["items"]} == {debt_issue["id"]}

    combined = get(f"project_id={project_a['id']}&type=feature&status=done&priority=high")
    assert [item["id"] for item in combined["items"]] == [feature_issue["id"]]

    page_one = get("page=1&page_size=2")
    page_two = get("page=2&page_size=2")
    assert page_one["total"] == 3 and page_one["pages"] == 2 and len(page_one["items"]) == 2
    assert len(page_two["items"]) == 1
    assert {item["id"] for item in page_one["items"]} | {item["id"] for item in page_two["items"]} == {
        login_issue["id"], feature_issue["id"], debt_issue["id"]
    }


def test_issue_validation_and_assignee_checks(client):
    admin = register_workspace(client)
    outsider = register_workspace(client, email="outsider@other.io", organization_name="Other Org")
    project = create_project(client, admin["headers"])

    invalid_type = client.post(
        "/api/issues", json={"title": "Bad type", "type": "epic", "project_id": project["id"]}, headers=admin["headers"]
    )
    assert invalid_type.status_code == 422

    missing_title = client.post(
        "/api/issues", json={"title": "", "project_id": project["id"]}, headers=admin["headers"]
    )
    assert missing_title.status_code == 422

    missing_project = client.post(
        "/api/issues", json={"title": "No project", "project_id": 99999}, headers=admin["headers"]
    )
    assert missing_project.status_code == 404

    outsider_assignee = client.post(
        "/api/issues",
        json={"title": "Outsider assignee", "project_id": project["id"], "assignee_id": outsider["user"]["id"]},
        headers=admin["headers"],
    )
    assert outsider_assignee.status_code == 400

    issue = create_issue(client, admin["headers"], project["id"], title="Valid issue")
    bad_update = client.patch(
        f"/api/issues/{issue['id']}", json={"assignee_id": outsider["user"]["id"]}, headers=admin["headers"]
    )
    assert bad_update.status_code == 400

    bad_priority = client.patch(f"/api/issues/{issue['id']}", json={"priority": "critical"}, headers=admin["headers"])
    assert bad_priority.status_code == 422

    # An empty PATCH is a safe no-op.
    empty = client.patch(f"/api/issues/{issue['id']}", json={}, headers=admin["headers"])
    assert empty.status_code == 200


def test_issue_delete_permissions_and_activity(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    pm = add_member(client, admin["headers"], "pm@acme.io", role="project_manager", full_name="PM One")
    dev_session = {"headers": {"Authorization": f"Bearer {client.post('/api/auth/login', json={'email': 'dev@acme.io', 'password': 'Password123!'}).json()['access_token']}"}}
    pm_session = {"headers": {"Authorization": f"Bearer {client.post('/api/auth/login', json={'email': 'pm@acme.io', 'password': 'Password123!'}).json()['access_token']}"}}
    project = create_project(client, admin["headers"])

    admin_issue = create_issue(client, admin["headers"], project["id"], title="Reported by admin")
    dev_issue = create_issue(client, dev_session["headers"], project["id"], title="Reported by developer")
    assert dev_issue["reporter"]["id"] == dev["user_id"]

    # A developer cannot delete an issue reported by someone else.
    denied = client.delete(f"/api/issues/{admin_issue['id']}", headers=dev_session["headers"])
    assert denied.status_code == 403
    # The reporter can delete their own issue.
    assert client.delete(f"/api/issues/{dev_issue['id']}", headers=dev_session["headers"]).status_code == 204
    # A project manager can delete any issue.
    assert client.delete(f"/api/issues/{admin_issue['id']}", headers=pm_session["headers"]).status_code == 204
    assert client.get(f"/api/issues/{admin_issue['id']}", headers=admin["headers"]).status_code == 404

    activities = client.get(f"/api/activities?project_id={project['id']}&page_size=100", headers=admin["headers"]).json()
    deleted_messages = [item["message"] for item in activities["items"] if item["action"] == "issue_deleted"]
    assert any("Reported by admin" in message for message in deleted_messages)
    assert any("Reported by developer" in message for message in deleted_messages)
    # Existing activity for deleted issues remains visible after the issue row is gone.
    assert any(
        item["action"] == "issue_created" and "Reported by admin" in item["message"]
        for item in activities["items"]
    )
