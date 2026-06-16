import json
import re
from langchain_core.output_parsers import StrOutputParser
from prompts import (
    CORE_ANALYSIS_PROMPT,
    ATS_SCORING_PROMPT,
    JOB_MATCH_PROMPT,
    INTERVIEW_QUESTIONS_PROMPT,
    IMPROVE_PROMPT,
    ENHANCED_RESUME_PROMPT,
)
from utils.llm_factory import get_llm


def _parse_json(text: str) -> dict:
    """
    Robustly extract and parse JSON from LLM output.
    Handles: raw JSON, ```json fences, extra text before/after.
    """
    text = text.strip()

    # Try 1: direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Try 2: strip markdown fences
    cleaned = re.sub(r"^```(?:json)?\s*", "", text, flags=re.MULTILINE)
    cleaned = re.sub(r"\s*```\s*$", "", cleaned, flags=re.MULTILINE).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Try 3: extract first { ... } block
    match = re.search(r"\{[\s\S]*\}", text)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass

    raise ValueError(
        f"Could not parse JSON from LLM response. "
        f"First 300 chars: {text[:300]}"
    )


async def run_core_analysis(resume_text: str) -> dict:
    llm = get_llm()
    chain = CORE_ANALYSIS_PROMPT | llm | StrOutputParser()
    result = await chain.ainvoke({"resume_text": resume_text})
    data = _parse_json(result)
    data.setdefault("summary", "")
    data.setdefault("skills", [])
    data.setdefault("strengths", [])
    data.setdefault("weaknesses", [])
    data.setdefault("experience_years", 0)
    data.setdefault("education", "")
    return data


async def run_ats_analysis(resume_text: str) -> dict:
    llm = get_llm()
    chain = ATS_SCORING_PROMPT | llm | StrOutputParser()
    result = await chain.ainvoke({"resume_text": resume_text})
    data = _parse_json(result)
    data.setdefault("ats_score", 0)
    data.setdefault("ats_reasons", [])
    data.setdefault("ats_suggestions", [])
    return data


async def run_job_match(resume_text: str, job_description: str) -> dict:
    llm = get_llm()
    chain = JOB_MATCH_PROMPT | llm | StrOutputParser()
    result = await chain.ainvoke({
        "resume_text": resume_text,
        "job_description": job_description,
    })
    data = _parse_json(result)
    data.setdefault("match_score", 0)
    data.setdefault("matched_skills", [])
    data.setdefault("missing_skills", [])
    data.setdefault("match_summary", "")
    return data


async def run_interview_questions(resume_text: str, job_role: str = "the role") -> dict:
    llm = get_llm()
    chain = INTERVIEW_QUESTIONS_PROMPT | llm | StrOutputParser()
    result = await chain.ainvoke({
        "resume_text": resume_text,
        "job_role": job_role or "the role",
    })
    data = _parse_json(result)
    data.setdefault("questions", [])
    return data


async def run_improve(resume_text: str) -> dict:
    llm = get_llm()
    chain = IMPROVE_PROMPT | llm | StrOutputParser()
    result = await chain.ainvoke({"resume_text": resume_text})
    data = _parse_json(result)
    data.setdefault("suggestions", [])
    return data


async def run_enhance_resume(resume_text: str, suggestions: list) -> dict:
    """
    Rewrites the full resume as ATS-optimized structured data.
    Incorporates AI coach suggestions into the rewrite.
    Returns a dict that resume_builder.py renders into a DOCX.
    """
    llm = get_llm()
    chain = ENHANCED_RESUME_PROMPT | llm | StrOutputParser()

    # Format coach suggestions as readable text for the prompt
    if suggestions:
        suggestions_text = "\n".join(
            f"- [{s.get('priority', 'medium').upper()}] {s.get('area', '')}: {s.get('suggestion', '')}"
            for s in suggestions
        )
    else:
        suggestions_text = "No prior coach suggestions — apply general ATS best practices comprehensively."

    result = await chain.ainvoke({
        "resume_text": resume_text,
        "suggestions": suggestions_text,
    })

    data = _parse_json(result)

    # Guarantee all required fields exist with safe defaults
    data.setdefault("full_name", "")
    data.setdefault("email", "")
    data.setdefault("phone", "")
    data.setdefault("location", "")
    data.setdefault("linkedin", "")
    data.setdefault("github", "")
    data.setdefault("professional_summary", "")
    data.setdefault("skills", [])
    data.setdefault("work_experience", [])
    data.setdefault("education", [])
    data.setdefault("projects", [])
    data.setdefault("certifications", [])
    return data