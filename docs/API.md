# DevTrack API Reference

Base URL (local): `http://127.0.0.1:8000/api`  
Interactive docs: `http://127.0.0.1:8000/docs` (Swagger UI) and `/redoc`  
OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

All endpoints except `POST /auth/register` and `POST /auth/login` require a Bearer JWT:

```
Authorization: Bearer <access_token>
```

## Error format

Application errors use a consistent JSON shape:

```json
{
  "detail": "Project not found.",
  "error_code": "not_found"
}
```

Validation errors return HTTP `422`:

```json
{
  "detail": "Validation failed: password: String should have at least 8 characters",
  "error_code": "validation_error",
  "errors": [{ "field": "password", "message": "String should have at least 8 characters" }]
}
```

| Status | Meaning |
| --- | --- |
| `200` | Success |
| `201` | Resource created |
| `204` | Deleted successfully (empty body) |
| `400` | Business rule violation (for example, end date before start date) |
| `401` | Missing, invalid or expired token, or wrong credentials |
| `403` | Authenticated, but the role or ownership does not allow the action |
| `404` | Record does not exist **in the caller's organization** |
| `409` | Conflict (duplicate key/email, active sprint already exists, read-only sprint) |
| `422` | Request validation failed |

Records in another organization are never revealed: lookups by id return `404`.

## Pagination and filtering

Paginated endpoints return:

```json
{
  "items": [],
  "total": 25,
  "page": 1,
  "page_size": 10,
  "pages": 3
}
```

`page` starts at `1`. `page_size` is between `1` and `100`. Filters combine with AND.

## Authentication

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Create a user and a new organization. The user becomes the workspace `admin`. Returns a token. |
| `POST` | `/auth/login` | Public | Exchange email and password for a JWT and user profile. |
| `GET` | `/auth/me` | Any member | Current user, role, job title and organization. |
| `GET` | `/users/me` | Any member | Same profile as `/auth/me`. |

Register body:

```json
{
  "full_name": "Alex Morgan",
  "email": "alex@company.com",
  "password": "StrongPass123!",
  "organization_name": "Acme Engineering"
}
```

`organization_name` is optional; if omitted, a personal workspace name is generated.

## Projects

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/projects` | Any member | List projects. Query: `page`, `page_size`, `status`, `search`. |
| `POST` | `/projects` | Admin, Project Manager | Create a project. Body: `name`, `key`, `description`, `status`, `start_date`, `end_date`, `member_ids`. |
| `GET` | `/projects/{id}` | Any member | Project details, members and progress counts. |
| `PATCH` | `/projects/{id}` | Admin, Project Manager | Update name, description, status, dates or `member_ids`. `key` is immutable. |
| `PUT` | `/projects/{id}/members` | Admin, Project Manager | Replace the project team. Body: `{ "user_ids": [1, 2] }`. The creator always stays. |
| `DELETE` | `/projects/{id}` | Admin | Delete the project, its issues, sprints and sprint links. Activity history stays. |

`key` must be 2–8 letters/numbers, start with a letter, and is stored uppercase. The first issue in a project is numbered `101`.

Project status: `planning`, `active`, `on_hold`, `completed`.

## Issues

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/issues` | Any member | Search and filter issues. |
| `POST` | `/issues` | Any member | Create an issue. Reporter is the current user. |
| `GET` | `/issues/{id}` | Any member | Get one issue. |
| `PATCH` | `/issues/{id}` | Any member | Update fields, status or assignee. |
| `DELETE` | `/issues/{id}` | Admin, Project Manager, or the reporter | Delete an issue. |

Query parameters for `GET /issues`:

| Parameter | Description |
| --- | --- |
| `search` | Case-insensitive match on title, description or issue key (for example `ATL-104`). |
| `project_id` | Filter by project. |
| `status` | `todo`, `in_progress`, `in_review`, `done`. |
| `priority` | `low`, `medium`, `high`, `urgent`. |
| `type` | `bug`, `feature`, `improvement`, `tech_debt`. |
| `assignee_id` | Filter by assignee user id. |
| `unassigned=true` | Only issues without an assignee. |
| `sprint_id` | Only issues linked to a sprint. |
| `page`, `page_size` | Pagination. |

Create body:

```json
{
  "title": "Checkout fails with expired promo code",
  "description": "Reproduction steps…",
  "type": "bug",
  "priority": "urgent",
  "status": "todo",
  "project_id": 1,
  "assignee_id": 5,
  "due_date": "2026-12-24"
}
```

Update notes:

- `project_id` cannot be changed.
- Setting `status` to `done` sets `completed_at`; reopening clears it.
- `due_date` and `assignee_id` accept `null` to clear them.
- An assignee must be a member of the caller's organization.
- `PATCH` with `{ "status": "in_progress" }` is the payload used by the Kanban board.

Response fields: `id`, `key` (for example `ATL-101`), `title`, `description`, `type`, `priority`, `status`, `project` (`id`, `name`, `key`), `assignee`, `reporter`, `sprint`, `created_at`, `updated_at`, `due_date`, `completed_at`.

## Sprints

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/sprints` | Any member | List sprints. Query: `page`, `page_size`, `project_id`, `status`. |
| `POST` | `/sprints` | Admin, Project Manager | Create a planned sprint. Body: `project_id`, `name`, `goal`, `start_date`, `end_date`. |
| `GET` | `/sprints/{id}` | Any member | Sprint details with its `issues` array and progress. |
| `PATCH` | `/sprints/{id}` | Admin, Project Manager | Update name, goal or dates. Not allowed on completed sprints. |
| `DELETE` | `/sprints/{id}` | Admin, Project Manager | Delete a sprint. Linked issues return to the backlog. |
| `POST` | `/sprints/{id}/start` | Admin, Project Manager | Move a planned sprint to `active`. Only one active sprint per project. |
| `POST` | `/sprints/{id}/complete` | Admin, Project Manager | Complete an active sprint, store `completed_at` and log `sprint_completed`. |
| `POST` | `/sprints/{id}/issues` | Admin, Project Manager | Add issues. Body: `{ "issue_ids": [1, 2] }`. |
| `DELETE` | `/sprints/{id}/issues/{issue_id}` | Admin, Project Manager | Remove one issue from the sprint. |

Rules:

- `end_date` cannot be before `start_date`.
- An issue can be in **one sprint at a time**, and only in a sprint of its own project.
- Completed sprints are read-only. Delete the sprint if it must be changed.
- `progress = completed_issues / total_issues * 100` (rounded to one decimal).

## Team

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/team/members` | Any member | List members with role, job title and workload. |
| `POST` | `/team/members` | Admin | Create a user and add them to the workspace. |
| `GET` | `/team/members/{membership_id}/tasks` | Any member | Paginated tasks assigned to a member. |
| `PATCH` | `/team/members/{membership_id}` | Admin | Change `role` and/or `job_title`. |
| `DELETE` | `/team/members/{membership_id}` | Admin | Remove a member, release their assigned issues and remove their project memberships. |

Create body:

```json
{
  "full_name": "Jordan Lee",
  "email": "jordan@company.com",
  "password": "InitialPass123!",
  "role": "developer",
  "job_title": "Platform Engineer"
}
```

Roles: `admin`, `project_manager`, `developer`.

Workload fields: `assigned_total`, `todo`, `in_progress`, `in_review`, `done`, `open`, `completion_rate`.

Safeguards:

- Only admins manage team members.
- The last admin cannot be demoted or removed.
- You cannot remove yourself.
- Email addresses are unique across DevTrack. An existing account cannot be added to another workspace in this version.

## Activity

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/activities` | Any member | Paginated activity timeline, newest first. |

Query: `page`, `page_size`, `project_id`, `action`, `actor_id`.

Logged actions: `project_created`, `project_updated`, `project_deleted`, `issue_created`, `issue_updated`, `issue_deleted`, `status_changed`, `task_assigned`, `sprint_started`, `sprint_completed`, `sprint_deleted`, `member_added`, `member_role_changed`, `member_removed`.

Deleted issues keep their activity entries. `issue_id` becomes `null`; the stored message and `issue_key` stay.

## Analytics

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/analytics/overview` | Any member | Dashboard and analytics data. Optional query: `project_id`. |

Response sections:

| Field | Contents |
| --- | --- |
| `summary` | `total_projects`, `total_tasks`, `open_issues`, `completed_tasks`, `active_sprints`, `team_productivity`, `team_members` |
| `task_distribution` | Counts for `todo`, `in_progress`, `in_review`, `done` |
| `priority_distribution` / `issues_by_priority` | Counts for urgent, high, medium and low |
| `completed_vs_pending` | `completed`, `pending` |
| `type_distribution` | Bug, feature, improvement and technical debt counts |
| `project_progress` | Per project: `progress`, `total`, `done` |
| `sprint_completion_rate` | `total_sprints`, `completed_sprints`, `rate` |
| `developer_workload` | Per member: `todo`, `in_progress`, `in_review`, `done`, `total`, `open` |
| `recent_activities` | Latest six timeline entries |

`team_productivity` is completed tasks divided by total tasks. `sprint_completion_rate.rate` is completed sprints divided by all sprints. Both are percentages rounded to one decimal.

## Health

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | API name, version and documentation links. |
| `GET` | `/api/health` | `{ "status": "ok" }`. |

## Quick curl example

```bash
# 1. Sign in to the seeded demo workspace
TOKEN=$(curl -s -X POST http://127.0.0.1:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@devtrack.dev","password":"Demo123!"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

# 2. Create an issue in project 1
curl -s -X POST http://127.0.0.1:8000/api/issues \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Document release checklist","type":"improvement","priority":"medium","project_id":1}'

# 3. Move it on the board
curl -s -X PATCH http://127.0.0.1:8000/api/issues/26 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"in_progress"}'
```
