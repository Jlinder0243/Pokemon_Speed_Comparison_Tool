"""SQLAlchemy engine, session factory, and declarative Base for all ORM models."""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DATABASE_URL = "sqlite:///./pokemon_spreads.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})  # required for SQLite + FastAPI's threaded request handling
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
