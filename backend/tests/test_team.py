from tests.conftest import add_member, bearer, create_issue, create_project, login, register_workspace


def test_team_members_workload_and_assigned_tasks(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One", job_title="Backend Engineer")
    other = add_member(client, admin["headers"], "other@acme.io", full_name="Other Dev")
    project = create_project(client, admin["headers"], member_ids=[dev["user_id"]])

    create_issue(client, admin["headers"], project["id"], title="Todo task", assignee_id=dev["user_id"], status="todo")
    create_issue(client, admin["headers"], project["id"], title="Doing task", assignee_id=dev["user_id"], status="in_progress")
    create_issue(client, admin["headers"], project["id"], title="Done task", assignee_id=dev["user_id"], status="done")
    create_issue(client, admin["headers"], project["id"], title="Unassigned task")

    members = client.get("/api/team/members", headers=dev_user_headers(client))
    assert members.status_code == 200
    by_email = {member["email"]: member for member in members.json()}
    assert set(by_email) == {"admin@acme.io", "dev@acme.io", "other@acme.io"}
    assert by_email["admin@acme.io"]["role"] == "admin"

    dev_member = by_email["dev@acme.io"]
    assert dev_member["id"] == dev["id"]
    assert dev_member["job_title"] == "Backend Engineer"
    assert dev_member["workload"]["assigned_total"] == 3
    assert dev_member["workload"]["todo"] == 1
    assert dev_member["workload"]["in_progress"] == 1
    assert dev_member["workload"]["done"] == 1
    assert dev_member["workload"]["open"] == 2
    assert dev_member["workload"]["completion_rate"] == 33.3
    assert by_email["other@acme.io"]["workload"]["assigned_total"] == 0

    tasks = client.get(f"/api/team/members/{dev['id']}/tasks?page=1&page_size=2", headers=admin["headers"])
    assert tasks.status_code == 200
    assert tasks.json()["total"] == 3
    assert len(tasks.json()["items"]) == 2
    assert tasks.json()["pages"] == 2
    done_tasks = client.get(f"/api/team/members/{dev['id']}/tasks?status=done", headers=admin["headers"]).json()
    assert done_tasks["total"] == 1 and done_tasks["items"][0]["title"] == "Done task"
    missing = client.get("/api/team/members/99999/tasks", headers=admin["headers"])
    assert missing.status_code == 404


def dev_user_headers(client):
    return login(client, "dev@acme.io")["headers"]


def test_add_member_duplicate_and_validation(client):
    admin = register_workspace(client)
    register_workspace(client, email="outsider@other.io", organization_name="Other Org")
    add_member(client, admin["headers"], "dev@acme.io")

    duplicate = client.post(
        "/api/team/members",
        json={"full_name": "Second Dev", "email": "dev@acme.io", "password": "Password123!", "role": "developer"},
        headers=admin["headers"],
    )
    assert duplicate.status_code == 409

    existing_user = client.post(
        "/api/team/members",
        json={"full_name": "Outsider", "email": "outsider@other.io", "password": "Password123!", "role": "developer"},
        headers=admin["headers"],
    )
    assert existing_user.status_code == 409

    weak_password = client.post(
        "/api/team/members",
        json={"full_name": "Weak User", "email": "weak@acme.io", "password": "short", "role": "developer"},
        headers=admin["headers"],
    )
    assert weak_password.status_code == 422

    bad_role = client.post(
        "/api/team/members",
        json={"full_name": "Bad Role", "email": "role@acme.io", "password": "Password123!", "role": "owner"},
        headers=admin["headers"],
    )
    assert bad_role.status_code == 422


def test_update_member_role_and_job_title(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    url = f"/api/team/members/{dev['id']}"

    promoted = client.patch(url, json={"role": "project_manager", "job_title": "Delivery Lead"}, headers=admin["headers"])
    assert promoted.status_code == 200
    assert promoted.json()["role"] == "project_manager"
    assert promoted.json()["job_title"] == "Delivery Lead"

    cleared_title = client.patch(url, json={"job_title": None}, headers=admin["headers"])
    assert cleared_title.status_code == 200
    assert cleared_title.json()["job_title"] is None
    assert cleared_title.json()["role"] == "project_manager"


def test_protect_last_admin_and_self_removal(client):
    admin = register_workspace(client)
    admin_membership = next(
        member for member in client.get("/api/team/members", headers=admin["headers"]).json()
        if member["email"] == "admin@acme.io"
    )
    demote = client.patch(
        f"/api/team/members/{admin_membership['id']}", json={"role": "developer"}, headers=admin["headers"]
    )
    assert demote.status_code == 409

    self_remove = client.delete(f"/api/team/members/{admin_membership['id']}", headers=admin["headers"])
    assert self_remove.status_code == 400

    second_admin = add_member(client, admin["headers"], "second@acme.io", role="admin", full_name="Second Admin")
    # With two admins, demotion is allowed.
    demoted = client.patch(
        f"/api/team/members/{admin_membership['id']}", json={"role": "project_manager"}, headers=admin["headers"]
    )
    assert demoted.status_code == 200
    # Now the second admin is the last one and cannot be demoted.
    second_membership = second_admin["id"]
    protected = client.patch(
        f"/api/team/members/{second_membership}", json={"role": "developer"}, headers=second_admin_headers(client)
    )
    assert protected.status_code == 409


def second_admin_headers(client):
    return login(client, "second@acme.io")["headers"]


def test_remove_member_releases_tasks_and_project_membership(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    project = create_project(client, admin["headers"], member_ids=[dev["user_id"]])
    issue = create_issue(client, admin["headers"], project["id"], title="Assigned work", assignee_id=dev["user_id"])

    removed = client.delete(f"/api/team/members/{dev['id']}", headers=admin["headers"])
    assert removed.status_code == 204

    project_after = client.get(f"/api/projects/{project['id']}", headers=admin["headers"]).json()
    assert dev["user_id"] not in {member["id"] for member in project_after["members"]}
    issue_after = client.get(f"/api/issues/{issue['id']}", headers=admin["headers"]).json()
    assert issue_after["assignee"] is None
    # Reporter remains valid.
    assert issue_after["reporter"]["id"] == admin["user"]["id"]

    members = client.get("/api/team/members", headers=admin["headers"]).json()
    assert dev["user_id"] not in {member["user_id"] for member in members}
    # A removed account can no longer sign in to a workspace.
    response = client.post("/api/auth/login", json={"email": "dev@acme.io", "password": "Password123!"})
    assert response.status_code == 401
