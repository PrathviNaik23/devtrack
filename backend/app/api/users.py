from fastapi import APIRouter, Depends

from app.core.deps import OrgContext, get_current_context
from app.schemas.user import UserMe
from app.services.serializers import user_me

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserMe, summary="Get the current user profile")
def get_me(ctx: OrgContext = Depends(get_current_context)) -> UserMe:
    return user_me(ctx.membership)
