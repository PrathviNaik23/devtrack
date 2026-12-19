"""Create database tables without loading demonstration data."""

from app.db.session import Base, engine
from app import models  # noqa: F401  (registers all ORM models on Base.metadata)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


if __name__ == "__main__":
    init_db()
    print("Database tables created.")
