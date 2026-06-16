from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import String, Text, Float, DateTime, func
from datetime import datetime
from config import get_settings

settings = get_settings()

engine = create_async_engine(
    settings.database_url,
    echo=False,
    connect_args={"check_same_thread": False},
)

# Export AsyncSessionLocal so SSE generators can open their own sessions.
# IMPORTANT: FastAPI's Depends(get_db) sessions close when the route returns,
# which is BEFORE the SSE generator runs. Always use AsyncSessionLocal directly
# inside async generators.
AsyncSessionLocal = async_sessionmaker(
    engine,
    expire_on_commit=False,
    class_=AsyncSession,
)


class Base(DeclarativeBase):
    pass


class AnalysisRecord(Base):
    __tablename__ = "analyses"

    id:             Mapped[int]         = mapped_column(primary_key=True, autoincrement=True)
    filename:       Mapped[str]         = mapped_column(String(255))
    resume_text:    Mapped[str]         = mapped_column(Text)

    # Core analysis
    summary:            Mapped[str | None]   = mapped_column(Text,  nullable=True)
    skills:             Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list
    strengths:          Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list
    weaknesses:         Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list
    experience_years:   Mapped[float | None] = mapped_column(Float, nullable=True)
    education:          Mapped[str | None]   = mapped_column(Text,  nullable=True)

    # ATS
    ats_score:          Mapped[float | None] = mapped_column(Float, nullable=True)
    ats_reasons:        Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list
    ats_suggestions:    Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list

    # Job match
    job_description:    Mapped[str | None]   = mapped_column(Text,  nullable=True)
    match_score:        Mapped[float | None] = mapped_column(Float, nullable=True)
    matched_skills:     Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list
    missing_skills:     Mapped[str | None]   = mapped_column(Text,  nullable=True)   # JSON list
    match_summary:      Mapped[str | None]   = mapped_column(Text,  nullable=True)

    # Interview + Coach
    interview_questions:     Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON list
    improvement_suggestions: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON list

    # ── Enhanced resume ────────────────────────────────────────────
    # Stores the full structured JSON returned by run_enhance_resume().
    # Used by GET /enhance/{id}/download to build the DOCX on demand.
    # NULL until POST /enhance/stream has completed successfully.
    enhanced_resume_data: Mapped[str | None] = mapped_column(Text, nullable=True)    # JSON object

    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session