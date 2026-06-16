from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# ─── Request Models ──────────────────────────────────────────────

class JobMatchRequest(BaseModel):
    analysis_id: int
    job_description: str = Field(..., min_length=50)


class InterviewRequest(BaseModel):
    analysis_id: int
    job_role: Optional[str] = None


class ImproveRequest(BaseModel):
    analysis_id: int


class EnhanceRequest(BaseModel):
    analysis_id: int


# ─── Response Models ─────────────────────────────────────────────

class CoreAnalysis(BaseModel):
    summary: str
    skills: list[str]
    strengths: list[str]
    weaknesses: list[str]
    experience_years: float
    education: str


class ATSAnalysis(BaseModel):
    ats_score: float = Field(..., ge=0, le=100)
    ats_reasons: list[str]
    ats_suggestions: list[str]


class JobMatchAnalysis(BaseModel):
    match_score: float = Field(..., ge=0, le=100)
    matched_skills: list[str]
    missing_skills: list[str]
    match_summary: str


class InterviewQuestion(BaseModel):
    category: str
    question: str
    tip: str


class ImprovementSuggestion(BaseModel):
    area: str
    suggestion: str
    priority: str  # high | medium | low


class AnalysisResponse(BaseModel):
    id: int
    filename: str
    summary: Optional[str] = None
    skills: Optional[list[str]] = None
    strengths: Optional[list[str]] = None
    weaknesses: Optional[list[str]] = None
    experience_years: Optional[float] = None
    education: Optional[str] = None
    ats_score: Optional[float] = None
    ats_reasons: Optional[list[str]] = None
    ats_suggestions: Optional[list[str]] = None
    job_description: Optional[str] = None
    match_score: Optional[float] = None
    matched_skills: Optional[list[str]] = None
    missing_skills: Optional[list[str]] = None
    match_summary: Optional[str] = None
    interview_questions: Optional[list[dict]] = None
    improvement_suggestions: Optional[list[dict]] = None
    has_enhanced_resume: Optional[bool] = False  # True once /enhance/stream completes
    created_at: datetime

    class Config:
        from_attributes = True


class HistoryItem(BaseModel):
    id: int
    filename: str
    ats_score: Optional[float] = None
    match_score: Optional[float] = None
    experience_years: Optional[float] = None
    created_at: datetime

    class Config:
        from_attributes = True