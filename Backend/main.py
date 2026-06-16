import os
import json
from pathlib import Path
from typing import AsyncGenerator

from fastapi import FastAPI, File, UploadFile, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from sse_starlette.sse import EventSourceResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
import aiofiles

from config import get_settings
from database import init_db, get_db, AsyncSessionLocal, AnalysisRecord
from schemas import (
    AnalysisResponse, HistoryItem,
    JobMatchRequest, InterviewRequest, ImproveRequest, EnhanceRequest,
)
from utils.extractor import extract_text
from utils.resume_builder import build_enhanced_resume_docx
from chains import (
    run_core_analysis, run_ats_analysis,
    run_job_match, run_interview_questions,
    run_improve, run_enhance_resume,
)

settings = get_settings()
app = FastAPI(title="ResumeIQ API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await init_db()
    Path(settings.upload_dir).mkdir(exist_ok=True)


# ─── Health ──────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "provider": settings.llm_provider, "model": settings.llm_model}


# ─── Upload ──────────────────────────────────────────────────────

@app.post("/analyze/upload")
async def analyze_upload(file: UploadFile = File(...)):
    """Upload resume → extract text → save DB record → return analysis_id."""
    allowed = {".pdf", ".docx", ".txt"}
    ext = Path(file.filename).suffix.lower()
    if ext not in allowed:
        raise HTTPException(400, f"File type '{ext}' not supported. Use PDF, DOCX, or TXT.")

    content = await file.read()
    if len(content) > settings.max_file_size_mb * 1024 * 1024:
        raise HTTPException(413, f"File too large. Max {settings.max_file_size_mb}MB.")

    save_path = Path(settings.upload_dir) / file.filename
    async with aiofiles.open(save_path, "wb") as f:
        await f.write(content)

    try:
        resume_text = extract_text(str(save_path), file.filename)
    except ValueError as e:
        raise HTTPException(422, str(e))

    if not resume_text or len(resume_text.strip()) < 50:
        raise HTTPException(422, "Could not extract readable text. Please try a different format.")

    async with AsyncSessionLocal() as db:
        record = AnalysisRecord(filename=file.filename, resume_text=resume_text)
        db.add(record)
        await db.commit()
        await db.refresh(record)
        analysis_id = record.id

    return {"analysis_id": analysis_id, "filename": file.filename}


# ─── Analysis SSE Stream ──────────────────────────────────────────

@app.get("/analyze/{analysis_id}/stream")
async def analyze_stream(analysis_id: int):
    """
    SSE: runs core analysis + ATS scoring sequentially, saves results.
    Opens its OWN DB session — never uses Depends(get_db) in SSE generators
    because FastAPI closes Depends sessions before the generator body runs.
    """
    async def generator() -> AsyncGenerator[dict, None]:
        async with AsyncSessionLocal() as db:
            record = await db.get(AnalysisRecord, analysis_id)
            if not record:
                yield {"event": "error", "data": json.dumps({"error": "Analysis record not found."})}
                return

            resume_text = record.resume_text

            # Phase 1 — core
            yield {"event": "progress", "data": json.dumps({"step": "core", "message": "Analyzing resume content..."})}
            try:
                core = await run_core_analysis(resume_text)
                record.summary          = core.get("summary", "")
                record.skills           = json.dumps(core.get("skills", []))
                record.strengths        = json.dumps(core.get("strengths", []))
                record.weaknesses       = json.dumps(core.get("weaknesses", []))
                record.experience_years = float(core.get("experience_years") or 0)
                record.education        = core.get("education", "")
                await db.commit()
                yield {"event": "progress", "data": json.dumps({"step": "core", "message": "Core analysis complete ✓", "data": core})}
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"step": "core", "error": f"Core analysis failed: {e}"})}

            # Phase 2 — ATS
            yield {"event": "progress", "data": json.dumps({"step": "ats", "message": "Calculating ATS score..."})}
            try:
                ats = await run_ats_analysis(resume_text)
                record.ats_score       = float(ats.get("ats_score") or 0)
                record.ats_reasons     = json.dumps(ats.get("ats_reasons", []))
                record.ats_suggestions = json.dumps(ats.get("ats_suggestions", []))
                await db.commit()
                yield {"event": "progress", "data": json.dumps({"step": "ats", "message": "ATS analysis complete ✓", "data": ats})}
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"step": "ats", "error": f"ATS analysis failed: {e}"})}

            yield {"event": "done", "data": json.dumps({"analysis_id": analysis_id})}

    return EventSourceResponse(generator())


# ─── Get Analysis ─────────────────────────────────────────────────

@app.get("/analysis/{analysis_id}", response_model=AnalysisResponse)
async def get_analysis(analysis_id: int, db: AsyncSession = Depends(get_db)):
    record = await db.get(AnalysisRecord, analysis_id)
    if not record:
        raise HTTPException(404, "Analysis not found.")
    return _to_response(record)


# ─── Job Match Stream ─────────────────────────────────────────────

@app.post("/job-match/stream")
async def job_match_stream(req: JobMatchRequest):
    async def generator():
        async with AsyncSessionLocal() as db:
            record = await db.get(AnalysisRecord, req.analysis_id)
            if not record:
                yield {"event": "error", "data": json.dumps({"error": "Analysis not found."})}
                return
            yield {"event": "progress", "data": json.dumps({"message": "Matching resume to job description..."})}
            try:
                result = await run_job_match(record.resume_text, req.job_description)
                record.job_description = req.job_description
                record.match_score     = float(result.get("match_score") or 0)
                record.matched_skills  = json.dumps(result.get("matched_skills", []))
                record.missing_skills  = json.dumps(result.get("missing_skills", []))
                record.match_summary   = result.get("match_summary", "")
                await db.commit()
                yield {"event": "done", "data": json.dumps({"result": result})}
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"error": str(e)})}
    return EventSourceResponse(generator())


# ─── Interview Questions Stream ───────────────────────────────────

@app.post("/interview/stream")
async def interview_stream(req: InterviewRequest):
    async def generator():
        async with AsyncSessionLocal() as db:
            record = await db.get(AnalysisRecord, req.analysis_id)
            if not record:
                yield {"event": "error", "data": json.dumps({"error": "Analysis not found."})}
                return
            yield {"event": "progress", "data": json.dumps({"message": "Generating interview questions..."})}
            try:
                result = await run_interview_questions(record.resume_text, req.job_role or "the role")
                record.interview_questions = json.dumps(result.get("questions", []))
                await db.commit()
                yield {"event": "done", "data": json.dumps({"questions": result.get("questions", [])})}
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"error": str(e)})}
    return EventSourceResponse(generator())


# ─── AI Coach Stream ──────────────────────────────────────────────

@app.post("/improve/stream")
async def improve_stream(req: ImproveRequest):
    async def generator():
        async with AsyncSessionLocal() as db:
            record = await db.get(AnalysisRecord, req.analysis_id)
            if not record:
                yield {"event": "error", "data": json.dumps({"error": "Analysis not found."})}
                return
            yield {"event": "progress", "data": json.dumps({"message": "Running AI coach analysis..."})}
            try:
                result = await run_improve(record.resume_text)
                record.improvement_suggestions = json.dumps(result.get("suggestions", []))
                await db.commit()
                yield {"event": "done", "data": json.dumps({"suggestions": result.get("suggestions", [])})}
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"error": str(e)})}
    return EventSourceResponse(generator())


# ─── Enhance Resume Stream ────────────────────────────────────────

@app.post("/enhance/stream")
async def enhance_stream(req: EnhanceRequest):
    """
    SSE stream: rewrites the full resume as ATS-optimized structured data,
    incorporating all previous AI coach suggestions.
    Saves the result to enhanced_resume_data column.
    After this completes, use GET /enhance/{id}/download to get the DOCX.
    """
    async def generator():
        async with AsyncSessionLocal() as db:
            record = await db.get(AnalysisRecord, req.analysis_id)
            if not record:
                yield {"event": "error", "data": json.dumps({"error": "Analysis not found."})}
                return

            # Load any existing coach suggestions to incorporate into the rewrite
            existing_suggestions = []
            if record.improvement_suggestions:
                try:
                    existing_suggestions = json.loads(record.improvement_suggestions)
                except Exception:
                    pass

            yield {"event": "progress", "data": json.dumps({
                "step": "rewriting",
                "message": "Rewriting resume with ATS optimization..." + (
                    f" ({len(existing_suggestions)} coach suggestions applied)"
                    if existing_suggestions else " (applying general ATS best practices)"
                ),
            })}

            try:
                enhanced_data = await run_enhance_resume(record.resume_text, existing_suggestions)
                record.enhanced_resume_data = json.dumps(enhanced_data)
                await db.commit()

                yield {"event": "progress", "data": json.dumps({
                    "step": "ready",
                    "message": "Enhanced resume ready — preparing download...",
                })}
                yield {"event": "done", "data": json.dumps({
                    "analysis_id": req.analysis_id,
                    "candidate_name": enhanced_data.get("full_name", ""),
                    "ready": True,
                })}
            except Exception as e:
                yield {"event": "error", "data": json.dumps({"error": str(e)})}

    return EventSourceResponse(generator())


# ─── Download Enhanced Resume ─────────────────────────────────────

@app.get("/enhance/{analysis_id}/download")
async def download_enhanced_resume(
    analysis_id: int,
    db: AsyncSession = Depends(get_db),
):
    """
    Builds the ATS-optimized DOCX and streams it as a file download.
    Requires POST /enhance/stream to have completed first.
    """
    record = await db.get(AnalysisRecord, analysis_id)
    if not record:
        raise HTTPException(404, "Analysis not found.")
    if not record.enhanced_resume_data:
        raise HTTPException(
            404,
            "Enhanced resume not yet generated. "
            "Call POST /enhance/stream first, then download."
        )

    try:
        enhanced_data = json.loads(record.enhanced_resume_data)
    except Exception:
        raise HTTPException(500, "Enhanced resume data is corrupted. Please regenerate.")

    # Build DOCX bytes
    docx_bytes = build_enhanced_resume_docx(enhanced_data)

    # Safe filename: "John_Doe_ATS_Resume.docx"
    raw_name   = (enhanced_data.get("full_name") or record.filename.rsplit(".", 1)[0]).strip()
    safe_name  = "_".join(raw_name.split()) if raw_name else "Candidate"
    filename   = f"{safe_name}_ATS_Resume.docx"

    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(docx_bytes)),
        },
    )


# ─── History ──────────────────────────────────────────────────────

@app.get("/history", response_model=list[HistoryItem])
async def get_history(
    limit: int = Query(20, le=100),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AnalysisRecord).order_by(desc(AnalysisRecord.created_at)).limit(limit)
    )
    return result.scalars().all()


@app.delete("/analysis/{analysis_id}")
async def delete_analysis(analysis_id: int, db: AsyncSession = Depends(get_db)):
    record = await db.get(AnalysisRecord, analysis_id)
    if not record:
        raise HTTPException(404, "Analysis not found.")
    await db.delete(record)
    await db.commit()
    return {"deleted": True}


# ─── Internal helper ──────────────────────────────────────────────

def _to_response(record: AnalysisRecord) -> dict:
    """Convert ORM record → dict for AnalysisResponse (handles JSON string fields)."""
    def _parse(val):
        if val is None:
            return None
        if isinstance(val, str):
            try:
                return json.loads(val)
            except Exception:
                return val
        return val

    return {
        "id":                       record.id,
        "filename":                 record.filename,
        "summary":                  record.summary,
        "skills":                   _parse(record.skills),
        "strengths":                _parse(record.strengths),
        "weaknesses":               _parse(record.weaknesses),
        "experience_years":         record.experience_years,
        "education":                record.education,
        "ats_score":                record.ats_score,
        "ats_reasons":              _parse(record.ats_reasons),
        "ats_suggestions":          _parse(record.ats_suggestions),
        "job_description":          record.job_description,
        "match_score":              record.match_score,
        "matched_skills":           _parse(record.matched_skills),
        "missing_skills":           _parse(record.missing_skills),
        "match_summary":            record.match_summary,
        "interview_questions":      _parse(record.interview_questions),
        "improvement_suggestions":  _parse(record.improvement_suggestions),
        "has_enhanced_resume":      record.enhanced_resume_data is not None,
        "created_at":               record.created_at,
    }