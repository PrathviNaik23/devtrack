from datetime import datetime

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    pass


def utcnow() -> datetime:
    """Return the current UTC time as a naive datetime (portable across databases)."""
    return datetime.utcnow()


def _engine_args(url: str):
    args = {"pool_pre_ping": True, "future": True}
    if url.startswith("sqlite"):
        args["connect_args"] = {"check_same_thread": False}
    return args


engine = create_engine(settings.DATABASE_URL, **_engine_args(settings.DATABASE_URL))

if settings.DATABASE_URL.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
