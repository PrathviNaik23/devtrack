"""Reset the database and load a realistic DevTrack demonstration workspace.

Run from the backend directory:
    python -m app.db.seed --reset
"""

import argparse
from datetime import date, datetime, time, timedelta
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import Base, SessionLocal, engine, utcnow
from app.models import (
    ActivityLog,
    Issue,
    IssuePriority,
    IssueStatus,
    IssueType,
    Organization,
    OrganizationMember,
    Project,
    ProjectMember,
    ProjectStatus,
    Role,
    Sprint,
    SprintIssue,
    SprintStatus,
    User,
)
from app.services.helpers import (
    ISSUE_STATUS_LABELS,
    role_label,
    status_label,
)

DEMO_EMAIL = "demo@devtrack.dev"
DEMO_PASSWORD = "Demo123!"
ORG_NAME = "DevTrack Labs"
ORG_SLUG = "devtrack-labs"

TEAM = [
    ("demo@devtrack.dev", "Maya Chen", "admin", "Engineering Lead", "#4F8CFF"),
    ("daniel@devtrack.dev", "Daniel Okafor", "project_manager", "Senior Project Manager", "#8B5CF6"),
    ("sofia@devtrack.dev", "Sofia Ramirez", "project_manager", "Product Delivery Manager", "#EC4899"),
    ("liam@devtrack.dev", "Liam Patel", "developer", "Senior Frontend Engineer", "#22C55E"),
    ("aisha@devtrack.dev", "Aisha Rahman", "developer", "Backend Engineer", "#F59E0B"),
    ("noah@devtrack.dev", "Noah Williams", "developer", "Full-Stack Engineer", "#06B6D4"),
    ("emma@devtrack.dev", "Emma Fischer", "developer", "QA Automation Engineer", "#F97316"),
    ("lucas@devtrack.dev", "Lucas Moreau", "developer", "Platform Engineer", "#A3E635"),
]

PROJECTS = [
    {
        "key": "ATL",
        "name": "Atlas Commerce Platform",
        "description": (
            "Customer-facing commerce platform covering product discovery, cart, checkout and payments. "
            "The current focus is checkout reliability and a faster search experience."
        ),
        "status": ProjectStatus.ACTIVE,
        "start_offset": -45,
        "end_offset": 45,
        "created_days_ago": 45,
        "members": ["demo@devtrack.dev", "daniel@devtrack.dev", "liam@devtrack.dev", "aisha@devtrack.dev", "noah@devtrack.dev", "emma@devtrack.dev"],
    },
    {
        "key": "NIM",
        "name": "Nimbus Cloud API",
        "description": (
            "Multi-tenant public API and developer platform. Includes API keys, webhooks, usage metering "
            "and the observability needed to operate it at scale."
        ),
        "status": ProjectStatus.ACTIVE,
        "start_offset": -30,
        "end_offset": 60,
        "created_days_ago": 30,
        "members": ["demo@devtrack.dev", "sofia@devtrack.dev", "aisha@devtrack.dev", "noah@devtrack.dev", "lucas@devtrack.dev"],
    },
    {
        "key": "ORB",
        "name": "Orbit Design System",
        "description": (
            "Shared component library, design tokens and accessibility guidance for every product surface. "
            "Kickoff is planned for next week."
        ),
        "status": ProjectStatus.PLANNING,
        "start_offset": 7,
        "end_offset": 90,
        "created_days_ago": 10,
        "members": ["demo@devtrack.dev", "sofia@devtrack.dev", "liam@devtrack.dev", "emma@devtrack.dev"],
    },
]

SPRINTS = [
    {
        "project": "ATL",
        "name": "Sprint 24 · Checkout hardening",
        "goal": "Stabilize checkout, remove payment retry failures, and close the cart accessibility backlog.",
        "status": SprintStatus.COMPLETED,
        "start_offset": -28,
        "end_offset": -14,
        "created_days_ago": 31,
        "completed_at": lambda today: datetime.combine(today - timedelta(days=14), time(17, 0)),
    },
    {
        "project": "ATL",
        "name": "Sprint 25 · Search & personalization",
        "goal": "Ship faster product search and personalized recommendations to beta users.",
        "status": SprintStatus.ACTIVE,
        "start_offset": -7,
        "end_offset": 7,
        "created_days_ago": 10,
        "completed_at": None,
    },
]

# proj, number, title, description, type, priority, status, assignee, reporter,
# created_days_ago, due_in_days, completed_days_ago, updated_days_ago, sprint
ISSUE_ROWS = [
    ("ATL", 101, "Checkout fails when applying an expired promo code",
     "Applying an expired promotion returns a 500 error and clears the cart. The checkout service should reject the code with a clear message and keep the cart intact.",
     "bug", "urgent", "done", "aisha@devtrack.dev", "liam@devtrack.dev", 24, -15, 16, 16, "Sprint 24 · Checkout hardening"),
    ("ATL", 102, "Add Apple Pay to express checkout",
     "Shoppers on Safari should be able to pay with Apple Pay from the express checkout step. Includes merchant validation and a graceful fallback when the wallet is unavailable.",
     "feature", "high", "done", "liam@devtrack.dev", "sofia@devtrack.dev", 26, -14, 13, 13, "Sprint 24 · Checkout hardening"),
    ("ATL", 103, "Reduce cart drawer re-renders on quantity change",
     "Changing the quantity of one line item re-renders every row in the cart drawer. Memoize line items and move totals into a selector.",
     "improvement", "medium", "done", "noah@devtrack.dev", "daniel@devtrack.dev", 23, -16, 15, 15, "Sprint 24 · Checkout hardening"),
    ("ATL", 104, "Tax total is wrong for multi-currency orders",
     "Orders paid in EUR are charged tax using the USD rounding rules. Tax must be calculated in the settlement currency before conversion.",
     "bug", "high", "done", "aisha@devtrack.dev", "emma@devtrack.dev", 22, -15, 14, 14, "Sprint 24 · Checkout hardening"),
    ("ATL", 105, "Extract payment retry policy into shared service",
     "Retry logic is duplicated between the card and wallet payment flows. Move it into one configurable service with tests for backoff and idempotency.",
     "tech_debt", "medium", "done", "noah@devtrack.dev", "daniel@devtrack.dev", 20, -16, 14, 14, "Sprint 24 · Checkout hardening"),
    ("ATL", 106, "Persist recent searches for signed-in shoppers",
     "Store the last ten searches per shopper so they appear when returning to the storefront. Respect account deletion and clear-history actions.",
     "feature", "high", "done", "liam@devtrack.dev", "sofia@devtrack.dev", 9, 4, 2, 2, "Sprint 25 · Search & personalization"),
    ("ATL", 107, "Personalized product recommendations carousel",
     "Add a recommendation carousel to the product detail page using recent views and purchase history. Start with a small beta cohort and track click-through rate.",
     "feature", "high", "in_review", "noah@devtrack.dev", "sofia@devtrack.dev", 8, 3, None, 1, "Sprint 25 · Search & personalization"),
    ("ATL", 108, "Typeahead search with category suggestions",
     "Show category and brand suggestions while the shopper types. Debounce requests, support keyboard navigation, and announce result counts to screen readers.",
     "improvement", "medium", "in_progress", "liam@devtrack.dev", "daniel@devtrack.dev", 7, 5, None, 2, "Sprint 25 · Search & personalization"),
    ("ATL", 109, "Search returns archived products to beta users",
     "Archived products appear in search results for beta accounts. Filter by publish status before ranking and add a regression test.",
     "bug", "urgent", "in_progress", "aisha@devtrack.dev", "emma@devtrack.dev", 4, 1, None, 1, "Sprint 25 · Search & personalization"),
    ("ATL", 110, "Replace legacy search query builder",
     "The search endpoint still uses the legacy string-based query builder. Move it to parameter binding so filters compose safely and are easier to test.",
     "tech_debt", "low", "todo", None, "daniel@devtrack.dev", 3, 7, None, 3, "Sprint 25 · Search & personalization"),
    ("ATL", 111, "Add skeleton loaders to search results",
     "Search results pop in after a blank wait. Add skeleton cards that mirror the result grid and respect reduced-motion preferences.",
     "improvement", "medium", "todo", "emma@devtrack.dev", "sofia@devtrack.dev", 2, 6, None, 2, "Sprint 25 · Search & personalization"),
    ("NIM", 112, "Rate limiter blocks burst traffic from trusted partners",
     "Partner integrations that send short bursts are being throttled even when their daily quota is healthy. Token bucket refill should allow documented bursts.",
     "bug", "urgent", "in_progress", "aisha@devtrack.dev", "lucas@devtrack.dev", 12, 2, None, 2, None),
    ("NIM", 113, "Organization-scoped API keys with rotation",
     "Let organizations create scoped API keys with expiration and zero-downtime rotation. Keys should be shown once and stored as a hash.",
     "feature", "high", "in_review", "noah@devtrack.dev", "sofia@devtrack.dev", 15, 5, None, 1, None),
    ("NIM", 114, "Webhook delivery retries with exponential backoff",
     "Failed webhook deliveries are dropped after the first attempt. Retry with exponential backoff and jitter for up to 24 hours, then mark the delivery as failed.",
     "feature", "high", "todo", "lucas@devtrack.dev", "demo@devtrack.dev", 11, 12, None, 5, None),
    ("NIM", 115, "Migrate legacy serializers to Pydantic v2",
     "Several v1 response models remain in the billing module. Port them to Pydantic v2 and remove the compatibility shim once coverage is green.",
     "tech_debt", "medium", "in_progress", "noah@devtrack.dev", "demo@devtrack.dev", 18, 8, None, 3, None),
    ("NIM", 116, "Pagination cursor breaks after record deletion",
     "Cursor pagination skips one record when the item at the cursor position is deleted. Switch to a stable (created_at, id) cursor.",
     "bug", "high", "todo", "aisha@devtrack.dev", "sofia@devtrack.dev", 6, 4, None, 6, None),
    ("NIM", 117, "Add OpenTelemetry traces to the API gateway",
     "Instrument the gateway with OpenTelemetry spans and propagate trace context to downstream services so slow requests can be diagnosed end to end.",
     "improvement", "medium", "done", "lucas@devtrack.dev", "demo@devtrack.dev", 20, -2, 3, 3, None),
    ("NIM", 118, "Usage metering export endpoint",
     "Customers need a daily usage export for their own billing reconciliation. Add an endpoint that returns metered units per API key and day.",
     "feature", "medium", "todo", None, "sofia@devtrack.dev", 5, 18, None, 5, None),
    ("NIM", 119, "Audit log timestamps missing timezone offset",
     "Audit log entries are serialized without a timezone, which makes ordering ambiguous for customers. Emit UTC timestamps in ISO 8601 format.",
     "bug", "medium", "in_review", "noah@devtrack.dev", "lucas@devtrack.dev", 4, 6, None, 1, None),
    ("ORB", 120, "Define color tokens for light and dark themes",
     "Create semantic color tokens for surfaces, text, borders and states in both themes. Include contrast checks for every text token pair.",
     "feature", "high", "todo", "liam@devtrack.dev", "sofia@devtrack.dev", 5, 14, None, 5, None),
    ("ORB", 121, "Build accessible Button and IconButton primitives",
     "Implement the first Orbit primitives with loading, disabled, focus-visible and icon-only states. Document usage and add interaction tests.",
     "feature", "high", "todo", "liam@devtrack.dev", "sofia@devtrack.dev", 5, 21, None, 5, None),
    ("ORB", 122, "Audit existing components for WCAG 2.2 gaps",
     "Review the current product components against WCAG 2.2 AA. Record gaps by component and prioritize them for the Orbit roadmap.",
     "improvement", "medium", "todo", "emma@devtrack.dev", "sofia@devtrack.dev", 3, 20, None, 3, None),
    ("ORB", 123, "Set up visual regression testing pipeline",
     "Add screenshot-based visual regression checks for Orbit components in CI. Start with Chromium and document how to update baselines.",
     "tech_debt", "medium", "todo", "emma@devtrack.dev", "demo@devtrack.dev", 2, 30, None, 2, None),
    ("ORB", 124, "Publish Figma token sync workflow",
     "Designers and engineers should share one source of truth for tokens. Document the export, review and release workflow between Figma and the package.",
     "feature", "medium", "todo", "sofia@devtrack.dev", "demo@devtrack.dev", 2, 25, None, 2, None),
    ("ORB", 125, "Document contribution and release process",
     "Write the contributor guide for Orbit: local setup, changesets, review expectations, accessibility checks and the release cadence.",
     "improvement", "low", "todo", None, "demo@devtrack.dev", 1, 35, None, 1, None),
]


def ago(now: datetime, *, days: int = 0, hours: int = 0, minutes: int = 0) -> datetime:
    return now - timedelta(days=days, hours=hours, minutes=minutes)


def _seed_activity(
    db: Session,
    *,
    organization_id: int,
    project_id: Optional[int],
    issue_id: Optional[int],
    actor_id: Optional[int],
    action: str,
    entity_type: str,
    entity_id: Optional[int],
    issue_key: Optional[str],
    message: str,
    created_at: datetime,
) -> None:
    db.add(
        ActivityLog(
            organization_id=organization_id,
            project_id=project_id,
            issue_id=issue_id,
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            issue_key=issue_key,
            message=message,
            created_at=created_at,
        )
    )


def seed_database(*, reset: bool = False) -> bool:
    """Create demonstration data. Returns False if data already exists and reset is False."""
    now = utcnow()
    today = date.today()

    if reset:
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        existing = db.execute(select(Organization).where(Organization.slug == ORG_SLUG)).scalars().first()
        if existing is not None and not reset:
            print("Demo data already exists. Run with --reset to rebuild it.")
            return False

        organization = Organization(
            name=ORG_NAME,
            slug=ORG_SLUG,
            created_at=ago(now, days=60),
            updated_at=ago(now, days=1),
        )
        db.add(organization)
        db.flush()

        # --- Team ---------------------------------------------------------
        users: dict[str, User] = {}
        memberships: dict[str, OrganizationMember] = {}
        for index, (email, full_name, role_value, job_title, color) in enumerate(TEAM):
            user = User(
                email=email,
                full_name=full_name,
                hashed_password=hash_password(DEMO_PASSWORD),
                avatar_color=color,
                created_at=ago(now, days=60, minutes=index),
                updated_at=ago(now, days=60, minutes=index),
            )
            db.add(user)
            db.flush()
            membership = OrganizationMember(
                organization_id=organization.id,
                user_id=user.id,
                role=Role(role_value),
                job_title=job_title,
                created_at=ago(now, days=60, minutes=index),
                updated_at=ago(now, days=60, minutes=index),
            )
            db.add(membership)
            users[email] = user
            memberships[email] = membership
        db.flush()

        # --- Projects -----------------------------------------------------
        projects: dict[str, Project] = {}
        for spec in PROJECTS:
            project = Project(
                organization_id=organization.id,
                name=spec["name"],
                key=spec["key"],
                description=spec["description"],
                status=spec["status"],
                start_date=today + timedelta(days=spec["start_offset"]),
                end_date=today + timedelta(days=spec["end_offset"]),
                created_by=users[DEMO_EMAIL].id,
                issue_counter=100,
                created_at=ago(now, days=spec["created_days_ago"], hours=2),
                updated_at=ago(now, days=1),
            )
            db.add(project)
            db.flush()
            projects[spec["key"]] = project
            for email in spec["members"]:
                db.add(ProjectMember(project_id=project.id, user_id=users[email].id, added_at=project.created_at))
            _seed_activity(
                db,
                organization_id=organization.id,
                project_id=project.id,
                issue_id=None,
                actor_id=users[DEMO_EMAIL].id,
                action="project_created",
                entity_type="project",
                entity_id=project.id,
                issue_key=None,
                message=f"created project {project.key} · {project.name}",
                created_at=project.created_at,
            )
        db.flush()

        # --- Sprints ------------------------------------------------------
        sprints: dict[str, Sprint] = {}
        for spec in SPRINTS:
            project = projects[spec["project"]]
            completed_at = spec["completed_at"](today) if spec["completed_at"] else None
            sprint = Sprint(
                organization_id=organization.id,
                project_id=project.id,
                name=spec["name"],
                goal=spec["goal"],
                status=spec["status"],
                start_date=today + timedelta(days=spec["start_offset"]),
                end_date=today + timedelta(days=spec["end_offset"]),
                completed_at=completed_at,
                created_at=ago(now, days=spec["created_days_ago"], hours=3),
                updated_at=completed_at or ago(now, days=1),
            )
            db.add(sprint)
            db.flush()
            sprints[spec["name"]] = sprint

        # --- Issues -------------------------------------------------------
        issue_models: list[Issue] = []
        for row in ISSUE_ROWS:
            (
                project_key, number, title, description, type_value, priority_value, status_value,
                assignee_email, reporter_email, created_days, due_in_days, completed_days, updated_days, sprint_name,
            ) = row
            project = projects[project_key]
            created_at = ago(now, days=created_days, hours=2 + (number % 4))
            completed_at = ago(now, days=completed_days, hours=3) if completed_days is not None else None
            if status_value == "todo":
                updated_at = created_at
            elif completed_at is not None:
                updated_at = completed_at
            else:
                updated_at = ago(now, days=updated_days, hours=1)
            if updated_at < created_at:
                updated_at = created_at

            issue = Issue(
                organization_id=organization.id,
                project_id=project.id,
                issue_key=f"{project_key}-{number}",
                title=title,
                description=description,
                type=IssueType(type_value),
                priority=IssuePriority(priority_value),
                status=IssueStatus(status_value),
                assignee_id=users[assignee_email].id if assignee_email else None,
                reporter_id=users[reporter_email].id,
                due_date=today + timedelta(days=due_in_days),
                completed_at=completed_at,
                created_at=created_at,
                updated_at=updated_at,
            )
            db.add(issue)
            db.flush()
            issue_models.append(issue)
            project.issue_counter = max(project.issue_counter, number)
            if sprint_name:
                db.add(SprintIssue(sprint_id=sprints[sprint_name].id, issue_id=issue.id, added_at=created_at))
        db.flush()

        # --- Activity timeline -------------------------------------------
        sprint_owner = users["daniel@devtrack.dev"]
        for spec in SPRINTS:
            sprint = sprints[spec["name"]]
            project = projects[spec["project"]]
            _seed_activity(
                db,
                organization_id=organization.id,
                project_id=project.id,
                issue_id=None,
                actor_id=sprint_owner.id,
                action="sprint_started",
                entity_type="sprint",
                entity_id=sprint.id,
                issue_key=None,
                message=f"started sprint '{sprint.name}'",
                created_at=datetime.combine(sprint.start_date, time(9, 30)),
            )
            if sprint.status == SprintStatus.COMPLETED:
                linked_done = sum(
                    1 for entry in ISSUE_ROWS if entry[13] == sprint.name and entry[6] == "done"
                )
                linked_total = sum(1 for entry in ISSUE_ROWS if entry[13] == sprint.name)
                rate = round(linked_done / linked_total * 100, 1) if linked_total else 0.0
                _seed_activity(
                    db,
                    organization_id=organization.id,
                    project_id=project.id,
                    issue_id=None,
                    actor_id=sprint_owner.id,
                    action="sprint_completed",
                    entity_type="sprint",
                    entity_id=sprint.id,
                    issue_key=None,
                    message=(
                        f"completed sprint '{sprint.name}' with {linked_done} of {linked_total} issues done "
                        f"({rate}%)"
                    ),
                    created_at=sprint.completed_at or ago(now, days=14),
                )

        for issue in issue_models:
            project = projects[issue.issue_key.split("-")[0]]
            assignee = next((user for user in users.values() if user.id == issue.assignee_id), None)
            reporter = next(user for user in users.values() if user.id == issue.reporter_id)
            project_manager = (
                users["daniel@devtrack.dev"] if project.key in ("ATL", "NIM") else users["sofia@devtrack.dev"]
            )
            _seed_activity(
                db,
                organization_id=organization.id,
                project_id=project.id,
                issue_id=issue.id,
                actor_id=reporter.id,
                action="issue_created",
                entity_type="issue",
                entity_id=issue.id,
                issue_key=issue.issue_key,
                message=f"created issue {issue.issue_key}: {issue.title}",
                created_at=issue.created_at,
            )
            if assignee is not None:
                assigned_at = min(issue.created_at + timedelta(hours=3), now - timedelta(minutes=20))
                _seed_activity(
                    db,
                    organization_id=organization.id,
                    project_id=project.id,
                    issue_id=issue.id,
                    actor_id=project_manager.id,
                    action="task_assigned",
                    entity_type="issue",
                    entity_id=issue.id,
                    issue_key=issue.issue_key,
                    message=f"assigned {issue.issue_key} to {assignee.full_name}",
                    created_at=assigned_at,
                )

            if issue.status != IssueStatus.TODO:
                if issue.status == IssueStatus.DONE:
                    moved_at = issue.completed_at or issue.updated_at
                    previous = IssueStatus.IN_REVIEW
                elif issue.status == IssueStatus.IN_REVIEW:
                    moved_at = issue.updated_at
                    previous = IssueStatus.IN_PROGRESS
                else:
                    moved_at = issue.updated_at
                    previous = IssueStatus.TODO
                _seed_activity(
                    db,
                    organization_id=organization.id,
                    project_id=project.id,
                    issue_id=issue.id,
                    actor_id=(assignee or project_manager).id,
                    action="status_changed",
                    entity_type="issue",
                    entity_id=issue.id,
                    issue_key=issue.issue_key,
                    message=(
                        f"moved {issue.issue_key} from {status_label(previous)} to {status_label(issue.status)}"
                    ),
                    created_at=moved_at,
                )
            if issue.status == IssueStatus.IN_REVIEW:
                edited_at = max(issue.updated_at - timedelta(hours=2), issue.created_at + timedelta(hours=1))
                _seed_activity(
                    db,
                    organization_id=organization.id,
                    project_id=project.id,
                    issue_id=issue.id,
                    actor_id=(assignee or project_manager).id,
                    action="issue_updated",
                    entity_type="issue",
                    entity_id=issue.id,
                    issue_key=issue.issue_key,
                    message=f"updated issue {issue.issue_key}: {issue.title}",
                    created_at=edited_at,
                )

        db.commit()

        print("DevTrack demo data created.")
        print(f"Organization: {ORG_NAME}")
        print(f"Projects: {len(PROJECTS)} | Team members: {len(TEAM)} | Issues: {len(ISSUE_ROWS)} | Sprints: {len(SPRINTS)} | Activities: {db.query(ActivityLog).count()}")
        print(f"Demo login: {DEMO_EMAIL} / {DEMO_PASSWORD}")
        print("Other team accounts use the same password.")
        return True
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed DevTrack demonstration data.")
    parser.add_argument("--reset", action="store_true", help="Drop existing tables before seeding.")
    args = parser.parse_args()
    seed_database(reset=args.reset)
