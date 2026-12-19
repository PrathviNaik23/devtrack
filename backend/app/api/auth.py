from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import OrgContext, get_current_context
from app.db.session import get_db
from app.schemas.auth import LoginRequest, RegisterRequest
from app.schemas.user import TokenResponse, UserMe
from app.services import auth_service
from app.services.serializers import user_me

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an account and workspace",
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return auth_service.register_user(db, payload)


@router.post("/login", response_model=TokenResponse, summary="Sign in with email and password")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return auth_service.login_user(db, payload)


@router.get("/me", response_model=UserMe, summary="Get the signed-in user and workspace")
def me(ctx: OrgContext = Depends(get_current_context)) -> UserMe:
    return user_me(ctx.membership)
