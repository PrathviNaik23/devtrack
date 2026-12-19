# DevTrack — Engineering Project & Issue Tracking Platform

DevTrack is a full-stack engineering management platform inspired by Linear, Jira and GitHub Issues. Teams use it to plan projects, track bugs and features on a Kanban board, run sprints, manage workload, follow an activity timeline and read delivery analytics.

- **Frontend:** React 18, TypeScript, Tailwind CSS, React Router, Axios, Recharts, Lucide React, dnd-kit
- **Backend:** Python 3.9+, FastAPI, SQLAlchemy 2, Pydantic v2, JWT (PyJWT), bcrypt
- **Database:** SQLite for local development; the SQLAlchemy configuration works with PostgreSQL
- **Tests:** pytest (API, permissions and data isolation) and Vitest + Testing Library (frontend interactions)

---

## 1. Quick start

Prerequisites: Python 3.9 or newer, Node.js 18 or newer, npm.

### Backend

```bash
cd devtrack/backend

python3 -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Create tables and load the demo workspace:
# 3 projects, 8 team members, 25 issues, 2 sprints, realistic activity.
python -m app.db.seed --reset

# Optional: create `.env` from the example in devtrack/ and adjust settings.
# The defaults work without a .env file.
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API: <http://127.0.0.1:8000>
- Swagger UI: <http://127.0.0.1:8000/docs>
- ReDoc: <http://127.0.0.1:8000/redoc>
- Health: <http://127.0.0.1:8000/api/health>

The API also creates missing tables on startup, so `python -m app.db.seed --reset` is the only command needed to get a populated database. To create an empty database instead, run `python -m app.db.init_db`.

### Frontend

Open a second terminal:

```bash
cd devtrack/frontend
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. The Axios client uses `http://127.0.0.1:8000/api` by default. To change it:

```bash
cp .env.example .env
# edit VITE_API_URL in frontend/.env, then restart the dev server
```

### Demo account

| Field | Value |
| --- | --- |
| Email | `demo@devtrack.dev` |
| Password | `Demo123!` |
| Role | Admin (Maya Chen, Engineering Lead) |

The login page has a **Open the demo workspace** button that signs in with this account. The seed script also creates seven teammates. Every seeded account uses the password `Demo123!`:

| Email | Name | Role | Job title |
| --- | --- | --- | --- |
| `daniel@devtrack.dev` | Daniel Okafor | Project Manager | Senior Project Manager |
| `sofia@devtrack.dev` | Sofia Ramirez | Project Manager | Product Delivery Manager |
| `liam@devtrack.dev` | Liam Patel | Developer | Senior Frontend Engineer |
| `aisha@devtrack.dev` | Aisha Rahman | Developer | Backend Engineer |
| `noah@devtrack.dev` | Noah Williams | Developer | Full-Stack Engineer |
| `emma@devtrack.dev` | Emma Fischer | Developer | QA Automation Engineer |
| `lucas@devtrack.dev` | Lucas Moreau | Developer | Platform Engineer |

---

## 2. What is implemented

### Authentication and accounts
- Registration creates a new organization and makes the first user its admin.
- Login returns a JWT. The token is stored in `localStorage` and sent as `Authorization: Bearer …`.
- Passwords are hashed with bcrypt. Tokens expire after 7 days by default.
- Protected routes redirect unauthenticated visitors to `/login` and return them to the original page after sign-in.
- Logout clears the session. An expired or invalid token signs the user out.
- Demo account button on the login page.

### Dashboard (`/dashboard`)
All values come from `GET /api/analytics/overview`, calculated from the database:
- Total projects, total tasks, open issues, completed tasks, active sprints, team productivity.
- Task distribution donut chart, project progress bar chart, priority distribution chart.
- Recent activity feed with links to the full timeline.
- A new workspace with no records gets an onboarding state instead of empty charts.

### Projects (`/projects`, `/projects/:id`)
- Paginated project cards with search and status filters.
- Create and edit projects: name, key, description, status, start/end dates, team members.
- Project detail page: status, progress, issue counts, dates, team and recent issues.
- Assign or change project members. The creator always stays on the project.
- Delete a project (admin only) with confirmation. Issues, sprints and sprint links are deleted with it.
- Project keys are unique per organization and are used in issue IDs (`ATL-101`).

### Issues (`/issues`)
- Types: Bug, Feature, Improvement, Technical debt.
- Priorities: Low, Medium, High, Urgent.
- Statuses: To Do, In Progress, In Review, Done.
- Fields: numeric id, issue key, title, description, type, priority, status, assignee, reporter, project, sprint, created date, due date, completed date.
- Full CRUD: create, view/edit in a modal, update, delete with confirmation.
- Global search, filters for project, status, priority, type and assignee (including Unassigned), all synced to the URL, with pagination.
- Click a row to edit it. Overdue dates are highlighted.
- Delete is allowed for admins, project managers and the reporter. Other developers do not see the delete button, and the API returns `403` if they call it.

### Kanban board (`/board`)
- Four droppable columns: To Do, In Progress, In Review, Done.
- Drag cards with mouse, touch or keyboard. The status change is applied immediately and persisted with `PATCH /api/issues/{id}`. If the request fails, the card returns to its previous column and an error toast is shown.
- Cards show issue key, priority, type, project key, assignee avatar, due date and sprint.
- Search and filters for project, priority and type, synced to the URL.
- Clicking a card opens the issue editor. Every status move is recorded as `status_changed` activity.

### Sprints (`/sprints`, `/sprints/:id`)
- List and filter sprints by project and status, with pagination.
- Create and edit sprints with name, project, goal, start date and end date.
- Sprint detail: progress, completed versus remaining issues, sprint length, goal and linked issues.
- Add backlog issues and remove linked issues. An issue belongs to one sprint at a time and only to a sprint of its own project.
- Start a planned sprint (one active sprint per project) and complete an active sprint.
- Completed sprints are read-only and remain available for reporting.
- Delete a sprint; its issues return to the backlog.
- Completing a sprint writes a `sprint_completed` activity entry.

### Team (`/team`)
- All members with avatar, job title, role, email and workload.
- Workload: assigned total, To Do, In Progress, In Review, Done, open count and completion rate.
- Admin-only add member, change role/job title and remove member.
- View assigned tasks with pagination and a link to the filtered Issues page.
- Removing a member frees their assigned issues and removes them from project teams.
- The last admin cannot be demoted or removed, and you cannot remove yourself.

### Activity timeline (`/activity`)
- Newest-first, grouped by day, with project filter and event-type filter, pagination and refresh.
- Tracks project created, issue created, issue updated, status changed, task assigned, sprint completed, sprint started, deletions and team changes.
- Issue history survives issue and project deletion.

### Analytics (`/analytics`)
- Scope selector for the whole workspace or one project.
- Completed vs pending tasks donut, issues by priority, bug/feature/improvement/tech-debt mix, sprint completion rate gauge, developer workload stacked bars, project progress bars.
- Hover tooltips on every chart and refresh button.

### Navigation and UX
- Collapsible sidebar on desktop (state saved in `localStorage`), slide-over sidebar on mobile.
- Top bar with global issue search and a New issue shortcut.
- Dark navy/charcoal glass surfaces, electric blue and violet accents, rounded cards, hover transitions and responsive layouts.
- Reusable components: buttons, inputs, modal with focus trap and Escape handling, confirm dialog, badges, avatars, progress bars, pagination, skeletons, empty states, error states and toasts.
- No placeholder links or fake buttons. Every action calls the API and shows loading, success or error feedback.

---

## 3. Project structure

```
devtrack/
├── backend/
│   ├── app/
│   │   ├── api/          # auth, users, projects, issues, sprints, team, activities, analytics
│   │   ├── core/         # settings, JWT/password security, role dependencies, exceptions
│   │   ├── db/           # engine/session, table init, seed script
│   │   ├── models/       # SQLAlchemy models and enums
│   │   ├── schemas/      # Pydantic request/response schemas
│   │   ├── services/     # business rules, permissions, serializers, analytics
│   │   └── main.py       # FastAPI app, CORS, exception handlers, routers
│   ├── tests/            # pytest suite
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/   # ui, layout, issues, projects, sprints, team, charts
│   │   ├── context/      # AuthContext, ToastContext
│   │   ├── hooks/        # useDebounce
│   │   ├── layouts/      # AppLayout, AuthLayout
│   │   ├── pages/        # all route pages
│   │   ├── services/     # Axios client and API service modules
│   │   ├── test/         # Vitest setup, helpers and tests
│   │   ├── types/        # shared TypeScript types
│   │   └── utils/        # labels, date helpers, formatting
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── tsconfig.json
├── docs/
│   └── API.md            # endpoint reference, error format, rules and curl examples
├── .env.example
├── .gitignore
└── README.md
```

---

## 4. Environment variables

Copy `devtrack/.env.example` to `devtrack/.env` to override backend defaults. Copy `frontend/.env.example` to `frontend/.env` to override the API URL.

| Variable | Default | Used by | Purpose |
| --- | --- | --- | --- |
| `APP_NAME` | `DevTrack API` | Backend | API title in docs |
| `ENVIRONMENT` | `development` | Backend | `test` disables automatic table creation |
| `DATABASE_URL` | `sqlite:///./devtrack.db` | Backend | SQLAlchemy connection URL. Relative SQLite paths are relative to `backend/`. |
| `AUTO_CREATE_TABLES` | `true` | Backend | Create missing tables on API startup |
| `JWT_SECRET_KEY` | development value | Backend | HMAC signing key. **Change it for shared or public deployments.** |
| `JWT_ALGORITHM` | `HS256` | Backend | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `10080` (7 days) | Backend | Token lifetime |
| `BCRYPT_ROUNDS` | `12` | Backend | Password hash cost |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Backend | Allowed browser origins |
| `VITE_API_URL` | `http://127.0.0.1:8000/api` | Frontend | Base URL of the API, including `/api` |

### PostgreSQL

The models use portable SQLAlchemy types, foreign keys, check constraints, unique constraints and indexes. To run on PostgreSQL:

1. Install a driver: `pip install psycopg2-binary` (or `psycopg[binary]` with a `postgresql+psycopg://` URL).
2. Set `DATABASE_URL=postgresql+psycopg2://user:password@host:5432/devtrack`.
3. Restart the API. For local development, `AUTO_CREATE_TABLES=true` creates the tables. For production, use a migration tool such as Alembic; the SQLite-only `PRAGMA foreign_keys` listener is skipped automatically for other databases.

The seed script drops and recreates all tables with `--reset`. Do not run it against a database you want to keep.

---

## 5. Database design

| Table | Key fields | Relationships and constraints |
| --- | --- | --- |
| `organizations` | `id`, `name`, `slug` | Unique slug. Root of all organization-scoped data. |
| `users` | `id`, `email`, `full_name`, `hashed_password`, `avatar_color`, `is_active` | Unique email. A user can have organization memberships. |
| `organization_members` | `id`, `organization_id`, `user_id`, `role`, `job_title` | Unique `(organization_id, user_id)`. Index on `(organization_id, role)`. Role check constraint. |
| `projects` | `id`, `organization_id`, `name`, `key`, `description`, `status`, `start_date`, `end_date`, `created_by`, `issue_counter` | Unique `(organization_id, key)`. Check that end date is not before start date. Index on `(organization_id, status)`. |
| `project_members` | `id`, `project_id`, `user_id`, `added_at` | Unique `(project_id, user_id)`. Both foreign keys cascade on delete. |
| `issues` | `id`, `organization_id`, `project_id`, `issue_key`, `title`, `description`, `type`, `priority`, `status`, `assignee_id`, `reporter_id`, `due_date`, `completed_at`, timestamps | Unique `(organization_id, issue_key)`. Indexes on organization/status, organization/priority, project/status and assignee. Check constraints for enums. Assignee is set to null if a user is removed; reporter is restricted. |
| `sprints` | `id`, `organization_id`, `project_id`, `name`, `goal`, `status`, `start_date`, `end_date`, `completed_at`, timestamps | Unique `(project_id, name)`. Check that end date is not before start date. Index on `(organization_id, status)`. |
| `sprint_issues` | `id`, `sprint_id`, `issue_id`, `added_at` | Unique `(sprint_id, issue_id)` and unique `issue_id`, so an issue belongs to at most one sprint. Cascade on sprint or issue deletion. |
| `activity_logs` | `id`, `organization_id`, `project_id`, `issue_id`, `actor_id`, `action`, `entity_type`, `entity_id`, `issue_key`, `message`, `created_at` | Indexes on organization/created and organization/action. Project, issue and actor become null when those records are deleted; the message remains. |

All API queries include the caller's `organization_id`. A request for another organization's record by id returns `404`.

---

## 6. Roles and permissions

The frontend hides controls that a role cannot use, and the backend enforces every rule again.

| Action | Admin | Project Manager | Developer |
| --- | --- | --- | --- |
| View projects, issues, sprints, team, activity, analytics | Yes | Yes | Yes |
| Create / edit projects and project members | Yes | Yes | No |
| Delete project | Yes | No | No |
| Create / edit issues, assign work, move status | Yes | Yes | Yes |
| Delete issue | Any issue | Any issue | Only issues they reported |
| Create / edit / delete sprints, start / complete, add / remove issues | Yes | Yes | No |
| Add members, change roles, remove members | Yes | No | No |

Rules such as "only one active sprint per project", "last admin stays", "an issue must be in the project's sprint" and "cannot change a completed sprint" are also enforced in the service layer.

---

## 7. API documentation

- Interactive Swagger UI: `http://127.0.0.1:8000/docs` (click **Authorize** and paste the token returned by `/api/auth/login`).
- Detailed reference with rules, payloads, status codes and curl examples: [`docs/API.md`](docs/API.md).

Main endpoint groups (all under `/api`):

| Group | Endpoints |
| --- | --- |
| Authentication | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Users | `GET /users/me` |
| Projects | `GET/POST /projects`, `GET/PATCH/DELETE /projects/{id}`, `PUT /projects/{id}/members` |
| Issues | `GET/POST /issues`, `GET/PATCH/DELETE /issues/{id}` |
| Sprints | `GET/POST /sprints`, `GET/PATCH/DELETE /sprints/{id}`, `POST /sprints/{id}/start`, `POST /sprints/{id}/complete`, `POST /sprints/{id}/issues`, `DELETE /sprints/{id}/issues/{issue_id}` |
| Team | `GET/POST /team/members`, `GET /team/members/{id}/tasks`, `PATCH/DELETE /team/members/{id}` |
| Activity | `GET /activities` |
| Analytics | `GET /analytics/overview` |
| Health | `GET /`, `GET /health` |

Pagination returns `{ items, total, page, page_size, pages }`. Errors return `{ detail, error_code }`; validation errors add an `errors` array with field names.

---

## 8. Seed data

`python -m app.db.seed --reset` builds the **DevTrack Labs** workspace:

- **3 projects:** Atlas Commerce Platform (active), Nimbus Cloud API (active), Orbit Design System (planning).
- **8 team members:** 1 admin, 2 project managers, 5 developers.
- **25 issues:** 7 done, 3 in review, 4 in progress, 11 to do across four types and four priorities.
- **2 sprints in Atlas:** Sprint 24 · Checkout hardening (completed, 5 of 5 done) and Sprint 25 · Search & personalization (active, 6 linked issues).
- **70 activity events:** project creation, issue creation, assignments, status moves, edits, sprint start and sprint completion, with timestamps spread across the last few weeks.

Seeded dashboard values: 3 projects, 25 tasks, 18 open issues, 7 completed tasks, 1 active sprint, 28.0% team productivity, 50.0% sprint completion rate.

Without `--reset`, the script does nothing if the demo organization already exists.

---

## 9. Tests

### Backend

```bash
cd devtrack/backend
source .venv/bin/activate
python -m pytest
```

42 tests, all passing. They use a fresh in-memory SQLite database per test with foreign keys enabled, so they never touch `devtrack.db`.

| File | Coverage |
| --- | --- |
| `test_auth.py` | Registration, duplicate email, login, wrong password, protected routes, invalid tokens, validation |
| `test_projects.py` | Project CRUD, search/status filters, pagination, member sync, duplicate keys, date validation, cross-org member rejection |
| `test_issues.py` | Create/get/update, sequential keys, completed timestamp, assignee and due-date clearing, search and every filter, pagination, delete permissions, activity entries |
| `test_sprints.py` | Create/edit, add/remove issues, duplicate additions, wrong-project issues, one active sprint rule, start, complete, read-only completed sprint, sprint events, deletion keeping issues |
| `test_team.py` | Workload sums, member tasks, duplicates, role edits, last-admin protection, self-removal, removal releasing tasks |
| `test_authorization.py` | Developer/PM/admin permission matrix and unauthenticated access |
| `test_isolation.py` | Two organizations cannot read, modify, reference or analyse each other's records |
| `test_validation.py` | Invalid keys, pagination bounds, enums, dates, malformed JSON, error shape, docs and health |
| `test_analytics.py` | Overview matches inserted records, project filter, stats change after mutations |

### Frontend

```bash
cd devtrack/frontend
npm test
```

9 tests, all passing, using Vitest, jsdom and Testing Library:

| File | Coverage |
| --- | --- |
| `src/test/LoginPage.test.tsx` | Empty-form validation, demo sign-in and redirect, rejected credentials |
| `src/test/IssueFormModal.test.tsx` | Title validation, full create payload, backend error handling |
| `src/test/IssuesPage.test.tsx` | URL filter loading, filter change refetch, search with debounced URL sync, empty state and clear filters, delete confirmation and refresh |

Production build and type-check:

```bash
cd devtrack/frontend
npm run build
```

---

## 10. Verification performed

- `python -m app.db.seed --reset` created 3 projects, 8 users, 25 issues, 2 sprints and 70 activities.
- `python -m pytest` → **42 passed**.
- `npm test` → **9 passed** (3 files).
- `npm run build` → TypeScript check passed and Vite produced the production bundle.
- Live browser checks were run against the local frontend and backend with the seeded database:
  - Signed out, then signed in with **Open the demo workspace**; the JWT was stored and `/dashboard` loaded.
  - The dashboard showed the seeded totals (3 projects, 25 issues, 18 open, 7 completed, 1 active sprint, 28% productivity), charts and activity feed.
  - Created and deleted issue ORB-126 from `/issues` (POST 201, DELETE 204, table refreshed). Search for `checkout` returned 2 results and synced the URL; clearing filters and page 2 of pagination worked.
  - Dragged ORB-125 from **To Do** to **In Progress** on `/board`; the PATCH succeeded, the new status persisted in the API and a status activity was logged.
  - Removed ATL-110 from active sprint 25 and added it back from the backlog panel.
  - Created and deleted a test project QAV; the project list returned to 3 cards. Added a test team member; the team list updated from 8 to 9 members.
  - Opened Projects, project detail, Sprints, sprint detail, Team, Activity and Analytics; charts and lists rendered against live API data. No page-level runtime exceptions occurred; React Router v7 future-flag warnings remain in the dev console.
  - The database was reseeded after these checks to restore the pristine demo workspace (`python -m app.db.seed --reset`).

---

## 11. Notes and current limitations

- **Single workspace per user.** Registration creates a workspace, and a user signs in to their first membership. Adding an existing email to another workspace is rejected; an email invite flow is not included.
- **No password reset or email delivery.** An admin sets an initial password when adding a member.
- **No real-time updates.** Dashboards refresh on load or when the Refresh button is clicked. Changes made by another user appear on the next fetch.
- **An issue can be in one sprint at a time.** There is no separate backlog table; backlog means issues with no sprint in the same project.
- **Kanban drag-and-drop** updates status only. Ordering inside a column is newest-first and is not manually sortable.
- **Board and sprint backlog show up to 100 issues** per project because the API caps `page_size` at 100. Larger instances would need pagination or a dedicated backlog endpoint.
- **No Alembic migrations.** Local development creates tables automatically. Use migrations before running a production database.
- **Demo credentials are public by design.** Change `JWT_SECRET_KEY` and the seeded passwords before deploying.
- **Frontend bundle.** The production build is a single JavaScript chunk of about 912 kB (257 kB gzipped); route-level code splitting is an easy next optimisation.

---

## 12. Troubleshooting

| Symptom | Fix |
| --- | --- |
| Login says "Cannot reach the DevTrack API" | Start the backend on port 8000 and check `VITE_API_URL`. |
| Demo login fails with 401 | Re-run `python -m app.db.seed --reset` from `backend/` with the virtualenv active. |
| CORS error in the browser | Add the frontend origin to `CORS_ORIGINS` in `.env` and restart the API. |
| `ModuleNotFoundError` in backend | Activate the virtualenv and run `pip install -r requirements.txt`. |
| Port already in use | Use `uvicorn app.main:app --port 8001` and update `VITE_API_URL`, or stop the other process. |
| Tests show stale tables | Tests use in-memory databases; re-run `pytest`. The seed `--reset` flag rebuilds the local file database. |
