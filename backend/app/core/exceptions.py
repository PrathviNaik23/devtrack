from typing import Any, Dict, Optional


class AppError(Exception):
    """Base class for expected application errors returned as JSON."""

    status_code: int = 400
    error_code: str = "bad_request"
    message: str = "Request could not be completed."

    def __init__(
        self,
        message: Optional[str] = None,
        *,
        status_code: Optional[int] = None,
        error_code: Optional[str] = None,
        details: Optional[Any] = None,
    ) -> None:
        self.message = message or self.message
        self.status_code = status_code or self.status_code
        self.error_code = error_code or self.error_code
        self.details = details
        super().__init__(self.message)


class BadRequestError(AppError):
    status_code = 400
    error_code = "bad_request"
    message = "The request is not valid."


class UnauthorizedError(AppError):
    status_code = 401
    error_code = "unauthorized"
    message = "Authentication is required."


class ForbiddenError(AppError):
    status_code = 403
    error_code = "forbidden"
    message = "You do not have permission to do this."


class NotFoundError(AppError):
    status_code = 404
    error_code = "not_found"
    message = "The requested record was not found."


class ConflictError(AppError):
    status_code = 409
    error_code = "conflict"
    message = "The request conflicts with the current state."

    def __init__(
        self,
        message: Optional[str] = None,
        *,
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(message, details=details)
