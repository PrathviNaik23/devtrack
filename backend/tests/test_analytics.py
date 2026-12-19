from datetime import date, timedelta

from tests.conftest import add_member, create_issue, create_project, create_sprint, register_workspace


def test_analytics_overview_matches_database_records(client):
    admin = register_workspace(client)
    dev = add_member(client, admin["headers"], "dev@acme.io", full_name="Dev One")
    second = create_project(client, admin["headers"], key="SEC", name="Second Project", status="planning")
    project = create_project(client, admin["headers"], key="MAIN", name="Main Project")

    create_issue(client, admin["headers"], project["id"], title="Todo bug", type="bug", priority="urgent",
                 status="todo", assignee_id=dev["user_id"])
    create_issue(client, admin["headers"], project["id"], title="Doing feature", type="feature", priority="high",
                 status="in_progress", assignee_id=dev["user_id"])
    done_issue = create_issue(client, admin["headers"], project["id"], title="Done improvement", type="improvement",
                              priority="medium", status="todo", assignee_id=admin["user"]["id"])
    create_issue(client, admin["headers"], second["id"], title="Debt task", type="tech_debt", priority="low",
                 status="todo")

    sprint = create_sprint(client, admin["headers"], project["id"], name="Sprint Done")
    active_sprint = create_sprint(client, admin["headers"], project["id"], name="Sprint Active")
    client.post(
        f"/api/sprints/{sprint['id']}/issues",
        json={"issue_ids": [done_issue["id"]]},
        headers=admin["headers"],
    )
    client.post(f"/api/sprints/{sprint['id']}/start", headers=admin["headers"])
    client.patch(f"/api/issues/{done_issue['id']}", json={"status": "done"}, headers=admin["headers"])
    client.post(f"/api/sprints/{sprint['id']}/complete", headers=admin["headers"])
    client.post(f"/api/sprints/{active_sprint['id']}/start", headers=admin["headers"])

    response = client.get("/api/analytics/overview", headers=admin["headers"])
    assert response.status_code == 200, response.text
    data = response.json()

    summary = data["summary"]
    assert summary["total_projects"] == 2
    assert summary["total_tasks"] == 4
    assert summary["open_issues"] == 3
    assert summary["completed_tasks"] == 1
    assert summary["active_sprints"] == 1
    assert summary["team_members"] == 2
    assert summary["team_productivity"] == 25.0

    task_dist = {item["status"]: item["value"] for item in data["task_distribution"]}
    assert task_dist == {"todo": 2, "in_progress": 1, "in_review": 0, "done": 1}
    assert [item["status"] for item in data["task_distribution"]] == ["todo", "in_progress", "in_review", "done"]

    priority_dist = {item["priority"]: item["value"] for item in data["priority_distribution"]}
    assert priority_dist == {"urgent": 1, "high": 1, "medium": 1, "low": 1}
    assert data["issues_by_priority"] == data["priority_distribution"]

    type_dist = {item["type"]: item["value"] for item in data["type_distribution"]}
    assert type_dist == {"bug": 1, "feature": 1, "improvement": 1, "tech_debt": 1}

    assert data["completed_vs_pending"] == {"completed": 1, "pending": 3}

    progress = {item["key"]: item for item in data["project_progress"]}
    assert progress["MAIN"]["total"] == 3 and progress["MAIN"]["done"] == 1
    assert progress["MAIN"]["progress"] == 33.3
    assert progress["SEC"]["progress"] == 0.0

    sprint_rate = data["sprint_completion_rate"]
    assert sprint_rate == {"total_sprints": 2, "completed_sprints": 1, "rate": 50.0}

    workload = {item["user_id"]: item for item in data["developer_workload"]}
    assert workload[dev["user_id"]]["todo"] == 1
    assert workload[dev["user_id"]]["in_progress"] == 1
    assert workload[dev["user_id"]]["open"] == 2
    assert workload[dev["user_id"]]["done"] == 0
    assert workload[admin["user"]["id"]]["done"] == 1
    assert len(data["developer_workload"]) == 2

    actions = {item["action"] for item in data["recent_activities"]}
    assert "sprint_completed" in actions
    assert len(data["recent_activities"]) <= 6


def test_analytics_project_filter(client):
    admin = register_workspace(client)
    project_a = create_project(client, admin["headers"], key="AAA", name="Alpha")
    project_b = create_project(client, admin["headers"], key="BBB", name="Beta")
    create_issue(client, admin["headers"], project_a["id"], title="A one", status="done")
    create_issue(client, admin["headers"], project_a["id"], title="A two", status="todo")
    create_issue(client, admin["headers"], project_b["id"], title="B one", type="feature", status="todo")
    sprint_b = create_sprint(client, admin["headers"], project_b["id"], name="Beta Sprint")
    client.post(f"/api/sprints/{sprint_b['id']}/start", headers=admin["headers"])

    filtered = client.get(f"/api/analytics/overview?project_id={project_a['id']}", headers=admin["headers"])
    assert filtered.status_code == 200
    data = filtered.json()
    assert data["summary"]["total_projects"] == 1
    assert data["summary"]["total_tasks"] == 2
    assert data["summary"]["completed_tasks"] == 1
    assert data["summary"]["active_sprints"] == 0
    assert data["summary"]["team_productivity"] == 50.0
    assert [item["key"] for item in data["project_progress"]] == ["AAA"]
    assert data["sprint_completion_rate"]["total_sprints"] == 0
    assert all(item["project"]["key"] == "AAA" for item in data["recent_activities"])

    missing = client.get("/api/analytics/overview?project_id=99999", headers=admin["headers"])
    assert missing.status_code == 404


def test_dashboard_stats_change_after_mutations(client):
    admin = register_workspace(client)
    empty = client.get("/api/analytics/overview", headers=admin["headers"]).json()
    assert empty["summary"]["total_projects"] == 0
    assert empty["summary"]["total_tasks"] == 0
    assert empty["summary"]["team_productivity"] == 0.0
    assert empty["task_distribution"][0]["value"] == 0

    project = create_project(client, admin["headers"], key="NEW")
    issue = create_issue(client, admin["headers"], project["id"], title="Fresh issue", status="in_progress")
    after_create = client.get("/api/analytics/overview", headers=admin["headers"]).json()
    assert after_create["summary"]["total_projects"] == 1
    assert after_create["summary"]["total_tasks"] == 1
    assert after_create["summary"]["open_issues"] == 1

    client.patch(f"/api/issues/{issue['id']}", json={"status": "done"}, headers=admin["headers"])
    after_done = client.get("/api/analytics/overview", headers=admin["headers"]).json()
    assert after_done["summary"]["completed_tasks"] == 1
    assert after_done["summary"]["open_issues"] == 0
    assert after_done["summary"]["team_productivity"] == 100.0
    assert after_done["project_progress"][0]["progress"] == 100.0
