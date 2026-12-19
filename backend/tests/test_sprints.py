from datetime import date, timedelta

from tests.conftest import add_member, create_issue, create_project, create_sprint, register_workspace


def test_sprint_lifecycle_and_issue_membership(client):
    admin = register_workspace(client)
    project = create_project(client, admin["headers"], key="TST")
    other_project = create_project(client, admin["headers"], key="OTH", name="Other")
    issue_a = create_issue(client, admin["headers"], project["id"], title="Issue A")
    issue_b = create_issue(client, admin["headers"], project["id"], title="Issue B", status="done")
    issue_c = create_issue(client, admin["headers"], project["id"], title="Issue C")
    foreign_issue = create_issue(client, admin["headers"], other_project["id"], title="Other project issue")

    sprint = create_sprint(client, admin["headers"], project["id"], name="Sprint 1", start_date=date.today().isoformat(),
                           end_date=(date.today() + timedelta(days=14)).isoformat())
    assert sprint["status"] == "planned"
    assert sprint["total_issues"] == 0 and sprint["progress"] == 0.0
    assert sprint["project"]["key"] == "TST"

    added = client.post(
        f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [issue_a["id"], issue_b["id"], issue_a["id"]]}, headers=admin["headers"]
    )
    assert added.status_code == 200
    assert added.json()["total_issues"] == 2
    assert added.json()["completed_issues"] == 1
    assert added.json()["remaining_issues"] == 1
    assert added.json()["progress"] == 50.0
    assert {item["key"] for item in added.json()["issues"]} == {issue_a["key"], issue_b["key"]}
    assert added.json()["issues"][0]["sprint"]["id"] == sprint["id"]

    # Adding an issue that is already in this sprint is idempotent.
    again = client.post(f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [issue_a["id"]]}, headers=admin["headers"])
    assert again.status_code == 200
    assert again.json()["total_issues"] == 2

    wrong_project = client.post(
        f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [foreign_issue["id"]]}, headers=admin["headers"]
    )
    assert wrong_project.status_code == 400

    missing_issue = client.post(
        f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [99999]}, headers=admin["headers"]
    )
    assert missing_issue.status_code == 404

    # Starting the sprint makes it active.
    started = client.post(f"/api/sprints/{sprint['id']}/start", headers=admin["headers"])
    assert started.status_code == 200
    assert started.json()["status"] == "active"
    assert client.post(f"/api/sprints/{sprint['id']}/start", headers=admin["headers"]).status_code == 409

    # A second sprint cannot start while the first one is active.
    second = create_sprint(client, admin["headers"], project["id"], name="Sprint 2")
    blocked_start = client.post(f"/api/sprints/{second['id']}/start", headers=admin["headers"])
    assert blocked_start.status_code == 409

    # A completed issue can be removed from an active sprint.
    removed = client.delete(f"/api/sprints/{sprint['id']}/issues/{issue_b['id']}", headers=admin["headers"])
    assert removed.status_code == 200
    assert removed.json()["total_issues"] == 1
    missing_link = client.delete(f"/api/sprints/{sprint['id']}/issues/{issue_b['id']}", headers=admin["headers"])
    assert missing_link.status_code == 404

    completed = client.post(f"/api/sprints/{sprint['id']}/complete", headers=admin["headers"])
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    assert completed.json()["completed_at"] is not None
    assert client.post(f"/api/sprints/{sprint['id']}/complete", headers=admin["headers"]).status_code == 409

    # Completed sprints are read-only.
    denied_add = client.post(f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [issue_c["id"]]}, headers=admin["headers"])
    assert denied_add.status_code == 409
    denied_remove = client.delete(f"/api/sprints/{sprint['id']}/issues/{issue_a['id']}", headers=admin["headers"])
    assert denied_remove.status_code == 409
    denied_edit = client.patch(f"/api/sprints/{sprint['id']}", json={"goal": "Changed"}, headers=admin["headers"])
    assert denied_edit.status_code == 409

    # Now the second sprint can start.
    started_second = client.post(f"/api/sprints/{second['id']}/start", headers=admin["headers"])
    assert started_second.status_code == 200

    activities = client.get(f"/api/activities?project_id={project['id']}&page_size=100", headers=admin["headers"]).json()
    sprint_events = [item for item in activities["items"] if item["action"] in ("sprint_completed", "sprint_started")]
    completed_event = next(item for item in sprint_events if item["action"] == "sprint_completed")
    assert completed_event["entity_type"] == "sprint"
    # The only remaining linked issue is still in To Do, so completion is 0 of 1.
    assert "0 of 1 issues done" in completed_event["message"]


def test_sprint_update_duplicate_conflict_and_delete(client):
    admin = register_workspace(client)
    project = create_project(client, admin["headers"])
    sprint = create_sprint(client, admin["headers"], project["id"], name="Sprint Alpha")
    issue = create_issue(client, admin["headers"], project["id"], title="In sprint")
    client.post(f"/api/sprints/{sprint['id']}/issues", json={"issue_ids": [issue["id"]]}, headers=admin["headers"])

    duplicate = client.post(
        "/api/sprints",
        json={
            "project_id": project["id"],
            "name": "sprint alpha",
            "goal": "Duplicate",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() + timedelta(days=5)).isoformat(),
        },
        headers=admin["headers"],
    )
    assert duplicate.status_code == 409

    patched = client.patch(
        f"/api/sprints/{sprint['id']}",
        json={"name": "Sprint Beta", "goal": "Updated goal"},
        headers=admin["headers"],
    )
    assert patched.status_code == 200
    assert patched.json()["name"] == "Sprint Beta"
    assert patched.json()["goal"] == "Updated goal"

    bad_dates = client.patch(
        f"/api/sprints/{sprint['id']}",
        json={"start_date": (date.today() + timedelta(days=10)).isoformat(), "end_date": date.today().isoformat()},
        headers=admin["headers"],
    )
    assert bad_dates.status_code == 400

    # The issue is in another sprint, so it cannot be added to a new sprint.
    other_sprint = create_sprint(client, admin["headers"], project["id"], name="Sprint Gamma")
    conflict = client.post(
        f"/api/sprints/{other_sprint['id']}/issues", json={"issue_ids": [issue["id"]]}, headers=admin["headers"]
    )
    assert conflict.status_code == 409

    deleted = client.delete(f"/api/sprints/{other_sprint['id']}", headers=admin["headers"])
    assert deleted.status_code == 204
    assert client.get(f"/api/sprints/{other_sprint['id']}", headers=admin["headers"]).status_code == 404

    # Deleting a sprint keeps its issues and clears their sprint assignment.
    assert client.delete(f"/api/sprints/{sprint['id']}", headers=admin["headers"]).status_code == 204
    issue_after = client.get(f"/api/issues/{issue['id']}", headers=admin["headers"])
    assert issue_after.status_code == 200
    assert issue_after.json()["sprint"] is None


def test_sprint_list_filters_pagination_and_validation(client):
    admin = register_workspace(client)
    project_a = create_project(client, admin["headers"], key="AAA")
    project_b = create_project(client, admin["headers"], key="BBB")
    one = create_sprint(client, admin["headers"], project_a["id"], name="A1")
    create_sprint(client, admin["headers"], project_a["id"], name="A2")
    create_sprint(client, admin["headers"], project_b["id"], name="B1")
    client.post(f"/api/sprints/{one['id']}/start", headers=admin["headers"])

    def get(query: str):
        response = client.get(f"/api/sprints?{query}", headers=admin["headers"])
        assert response.status_code == 200, response.text
        return response.json()

    assert get("")["total"] == 3
    page = get("page=1&page_size=2")
    assert len(page["items"]) == 2 and page["pages"] == 2
    assert get(f"project_id={project_b['id']}")["total"] == 1
    active = get("status=active")
    assert active["total"] == 1 and active["items"][0]["name"] == "A1"

    bad_dates = client.post(
        "/api/sprints",
        json={
            "project_id": project_a["id"],
            "name": "Bad dates",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() - timedelta(days=1)).isoformat(),
        },
        headers=admin["headers"],
    )
    assert bad_dates.status_code == 422

    missing_project = client.post(
        "/api/sprints",
        json={
            "project_id": 99999,
            "name": "No project",
            "start_date": date.today().isoformat(),
            "end_date": date.today().isoformat(),
        },
        headers=admin["headers"],
    )
    assert missing_project.status_code == 404

    empty_issues = client.post(f"/api/sprints/{one['id']}/issues", json={"issue_ids": []}, headers=admin["headers"])
    assert empty_issues.status_code == 422
