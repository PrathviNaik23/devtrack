from datetime import date, timedelta

from tests.conftest import add_member, create_issue, create_project, register_workspace


def test_project_crud_and_counts(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    project = create_project(client, admin["headers"], name="Alpha Platform", member_ids=[dev["user_id"]])

    assert project["key"] == "TST"
    assert project["status"] == "active"
    # Creator is always included, plus the assigned member.
    member_ids = {member["id"] for member in project["members"]}
    assert admin["user"]["id"] in member_ids
    assert dev["user_id"] in member_ids
    assert project["total_issues"] == 0 and project["progress"] == 0.0

    issue_one = create_issue(client, admin["headers"], project["id"], title="First issue")
    create_issue(client, admin["headers"], project["id"], title="Second issue", status="done")

    fetched = client.get(f"/api/projects/{project['id']}", headers=admin["headers"])
    assert fetched.status_code == 200
    body = fetched.json()
    assert body["total_issues"] == 2
    assert body["completed_issues"] == 1
    assert body["open_issues"] == 1
    assert body["progress"] == 50.0
    assert issue_one["project"]["id"] == project["id"]

    patched = client.patch(
        f"/api/projects/{project['id']}",
        json={"name": "Alpha Platform v2", "status": "on_hold", "end_date": (date.today() + timedelta(days=60)).isoformat()},
        headers=admin["headers"],
    )
    assert patched.status_code == 200
    assert patched.json()["name"] == "Alpha Platform v2"
    assert patched.json()["status"] == "on_hold"

    deleted = client.delete(f"/api/projects/{project['id']}", headers=admin["headers"])
    assert deleted.status_code == 204
    assert client.get(f"/api/projects/{project['id']}", headers=admin["headers"]).status_code == 404
    # Deleting a project also deletes its issues.
    assert client.get(f"/api/issues/{issue_one['id']}", headers=admin["headers"]).status_code == 404


def test_project_list_filters_search_and_pagination(client):
    admin = register_workspace(client)
    first = create_project(client, admin["headers"], key="AAA", name="Alpha")
    create_project(client, admin["headers"], key="BBB", name="Beta", status="planning")
    create_project(client, admin["headers"], key="CCC", name="Gamma", status="completed")

    all_projects = client.get("/api/projects", headers=admin["headers"]).json()
    assert all_projects["total"] == 3
    # Newest first.
    assert [item["key"] for item in all_projects["items"]] == ["CCC", "BBB", "AAA"]

    page_one = client.get("/api/projects?page=1&page_size=2", headers=admin["headers"]).json()
    assert len(page_one["items"]) == 2
    assert page_one["pages"] == 2
    assert page_one["total"] == 3

    planning = client.get("/api/projects?status=planning", headers=admin["headers"]).json()
    assert planning["total"] == 1
    assert planning["items"][0]["key"] == "BBB"

    search = client.get("/api/projects?search=alp", headers=admin["headers"]).json()
    assert search["total"] == 1
    assert search["items"][0]["key"] == "AAA"

    out_of_range = client.get("/api/projects?page=5&page_size=2", headers=admin["headers"]).json()
    assert out_of_range["items"] == []
    assert out_of_range["pages"] == 2
    assert first["id"] in {item["id"] for item in all_projects["items"]}


def test_project_member_sync_endpoint(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io")
    other = add_member(client, admin["headers"], "other@acme.io")
    project = create_project(client, admin["headers"], member_ids=[dev["user_id"]])
    url = f"/api/projects/{project['id']}/members"

    updated = client.put(url, json={"user_ids": [other["user_id"]]}, headers=admin["headers"])
    assert updated.status_code == 200
    member_ids = {member["id"] for member in updated.json()["members"]}
    # Creator stays even when omitted, dev is removed and other is added.
    assert member_ids == {admin["user"]["id"], other["user_id"]}

    via_patch = client.patch(
        f"/api/projects/{project['id']}", json={"member_ids": [dev["user_id"], other["user_id"]]}, headers=admin["headers"]
    )
    assert via_patch.status_code == 200
    assert {member["id"] for member in via_patch.json()["members"]} == {
        admin["user"]["id"], dev["user_id"], other["user_id"]
    }


def test_project_validation_and_conflicts(client):
    admin = register_workspace(client)
    outsider = register_workspace(client, email="outsider@other.io", organization_name="Other Org")
    create_project(client, admin["headers"], key="TST")

    duplicate = client.post(
        "/api/projects",
        json={"name": "Duplicate", "key": "tst", "description": "", "status": "planning"},
        headers=admin["headers"],
    )
    assert duplicate.status_code == 409

    today = date.today()
    bad_dates = client.post(
        "/api/projects",
        json={
            "name": "Bad dates",
            "key": "BAD",
            "start_date": today.isoformat(),
            "end_date": (today - timedelta(days=1)).isoformat(),
        },
        headers=admin["headers"],
    )
    assert bad_dates.status_code == 422

    bad_key = client.post(
        "/api/projects",
        json={"name": "Bad key", "key": "1!"},
        headers=admin["headers"],
    )
    assert bad_key.status_code == 422

    two = create_project(client, admin["headers"], key="TWO", name="Two")
    bad_update = client.patch(
        f"/api/projects/{two['id']}",
        json={"start_date": (today + timedelta(days=5)).isoformat(), "end_date": today.isoformat()},
        headers=admin["headers"],
    )
    assert bad_update.status_code == 400

    outsider_member = client.post(
        "/api/projects",
        json={"name": "Bad member", "key": "BADM", "member_ids": [outsider["user"]["id"]]},
        headers=admin["headers"],
    )
    assert outsider_member.status_code == 400
