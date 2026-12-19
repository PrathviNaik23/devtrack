from fastapi import APIRouter

from app.api import activities, analytics, auth, issues, projects, sprints, team, users

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(projects.router)
api_router.include_router(issues.router)
api_router.include_router(sprints.router)
api_router.include_router(team.router)
api_router.include_router(activities.router)
api_router.include_router(analytics.router)
