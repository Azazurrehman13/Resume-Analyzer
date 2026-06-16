"""
resume_builder.py
─────────────────
Builds a professional ATS-optimized DOCX from structured resume data
returned by run_enhance_resume().

Design decisions (all ATS-motivated):
  - Single-column layout only — multi-column confuses most ATS parsers
  - No tables for layout — ATS reads table cells out of order
  - No text boxes, headers/footers for content — ATS skips them
  - Standard section titles — ATS looks for "Work Experience", "Education", etc.
  - Calibri font — highest ATS compatibility among modern fonts
  - Bullet points via List Bullet style — not unicode characters
  - 1-inch margins — standard for US Letter, maximizes content area
"""

import io
from typing import Any, Dict

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement


# ── Color tokens ──────────────────────────────────────────────────
COLOR_NAME    = RGBColor(0x1B, 0x38, 0x8E)   # deep navy   — candidate name
COLOR_SECTION = RGBColor(0x1B, 0x38, 0x8E)   # same navy   — section headers
COLOR_BODY    = RGBColor(0x1A, 0x1A, 0x1A)   # near-black  — all body text
COLOR_MUTED   = RGBColor(0x55, 0x55, 0x66)   # gray        — dates, contact, GPA
DIVIDER_HEX   = "1B388E"                      # for XML border color


# ── Low-level helpers ─────────────────────────────────────────────

def _font(run, name="Calibri", size=11, bold=False, italic=False, color=None):
    """Apply font properties to a Run."""
    run.font.name   = name
    run.font.size   = Pt(size)
    run.font.bold   = bold
    run.font.italic = italic
    if color:
        run.font.color.rgb = color


def _para_spacing(para, before=0, after=3):
    """Set paragraph spacing (points)."""
    para.paragraph_format.space_before = Pt(before)
    para.paragraph_format.space_after  = Pt(after)


def _add_rule(doc):
    """
    Add a thin navy horizontal rule under a section heading.
    Implemented as a paragraph bottom-border (ATS-safe — no tables).
    """
    p = doc.add_paragraph()
    _para_spacing(p, before=0, after=4)
    pPr  = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bot  = OxmlElement("w:bottom")
    bot.set(qn("w:val"),   "single")
    bot.set(qn("w:sz"),    "6")        # 0.75 pt
    bot.set(qn("w:space"), "1")
    bot.set(qn("w:color"), DIVIDER_HEX)
    pBdr.append(bot)
    pPr.append(pBdr)


def _section_heading(doc, title: str):
    """
    Uppercase section title in navy + thin rule below.
    Using a plain paragraph (not a Heading style) keeps the
    document compatible with ATS systems that misparse heading styles.
    """
    p = doc.add_paragraph()
    _para_spacing(p, before=12, after=2)
    run = p.add_run(title.upper())
    _font(run, size=11, bold=True, color=COLOR_SECTION)
    _add_rule(doc)


def _two_col_line(doc, left: str, right: str, left_size=11, right_size=10):
    """
    Single paragraph: bold left text + gray right text (dates / location).
    Uses a tab stop at the right margin so dates stay right-aligned.
    """
    p = doc.add_paragraph()
    _para_spacing(p, before=8, after=1)

    # Right-align tab stop at 9360 DXA (6.5 inches = content width for 1" margins)
    pPr = p._p.get_or_add_pPr()
    tabs = OxmlElement("w:tabs")
    tab  = OxmlElement("w:tab")
    tab.set(qn("w:val"),    "right")
    tab.set(qn("w:leader"), "none")
    tab.set(qn("w:pos"),    "9360")
    tabs.append(tab)
    pPr.append(tabs)

    r_left = p.add_run(left)
    _font(r_left, size=left_size, bold=True, color=COLOR_BODY)

    if right:
        r_tab = p.add_run("\t")
        r_tab.font.size = Pt(right_size)
        r_right = p.add_run(right)
        _font(r_right, size=right_size, italic=True, color=COLOR_MUTED)

    return p


def _bullet_point(doc, text: str):
    """Add one ATS-safe bullet using the built-in List Bullet style."""
    p = doc.add_paragraph(style="List Bullet")
    _para_spacing(p, before=0, after=2)
    p.paragraph_format.left_indent   = Inches(0.25)
    p.paragraph_format.first_line_indent = Inches(-0.15)
    run = p.add_run(text.strip())
    _font(run, size=10.5, color=COLOR_BODY)
    return p


def _body_para(doc, text: str, size=10.5, italic=False, color=None):
    """Add a plain body paragraph."""
    p = doc.add_paragraph()
    _para_spacing(p, before=2, after=3)
    run = p.add_run(text)
    _font(run, size=size, italic=italic, color=color or COLOR_BODY)
    return p


# ── Main builder ──────────────────────────────────────────────────

def build_enhanced_resume_docx(data: Dict[str, Any]) -> bytes:
    """
    Build an ATS-optimized DOCX from structured resume data.

    Args:
        data: dict matching ENHANCED_RESUME_PROMPT output schema

    Returns:
        Raw DOCX bytes — ready to send as an HTTP file download.
    """
    doc = Document()

    # ── Page setup ────────────────────────────────────────────────
    sec = doc.sections[0]
    sec.page_width    = Inches(8.5)
    sec.page_height   = Inches(11)
    sec.top_margin    = Inches(0.9)
    sec.bottom_margin = Inches(0.9)
    sec.left_margin   = Inches(1.0)
    sec.right_margin  = Inches(1.0)

    # ── Default document font ─────────────────────────────────────
    doc.styles["Normal"].font.name = "Calibri"
    doc.styles["Normal"].font.size = Pt(11)

    # ─────────────────────────────────────────────────────────────
    # 1. CANDIDATE NAME
    # ─────────────────────────────────────────────────────────────
    name = (data.get("full_name") or "Candidate").strip()
    p_name = doc.add_paragraph()
    p_name.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _para_spacing(p_name, before=0, after=4)
    r_name = p_name.add_run(name)
    _font(r_name, size=22, bold=True, color=COLOR_NAME)

    # ─────────────────────────────────────────────────────────────
    # 2. CONTACT LINE  (email · phone · location · linkedin · github)
    # ─────────────────────────────────────────────────────────────
    contact_fields = ["email", "phone", "location", "linkedin", "github"]
    contact_parts  = [data.get(f, "").strip() for f in contact_fields if data.get(f, "").strip()]

    if contact_parts:
        p_contact = doc.add_paragraph()
        p_contact.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _para_spacing(p_contact, before=0, after=10)
        r_contact = p_contact.add_run("  ·  ".join(contact_parts))
        _font(r_contact, size=10, color=COLOR_MUTED)

    # ─────────────────────────────────────────────────────────────
    # 3. PROFESSIONAL SUMMARY
    # ─────────────────────────────────────────────────────────────
    summary = (data.get("professional_summary") or "").strip()
    if summary:
        _section_heading(doc, "Professional Summary")
        p_sum = doc.add_paragraph()
        _para_spacing(p_sum, before=4, after=4)
        r_sum = p_sum.add_run(summary)
        _font(r_sum, size=10.5, color=COLOR_BODY)

    # ─────────────────────────────────────────────────────────────
    # 4. SKILLS
    # ─────────────────────────────────────────────────────────────
    skills = [s.strip() for s in data.get("skills", []) if s.strip()]
    if skills:
        _section_heading(doc, "Skills")
        # Group into rows of 6 for readability
        rows = [skills[i:i + 6] for i in range(0, len(skills), 6)]
        for row in rows:
            p_row = doc.add_paragraph()
            _para_spacing(p_row, before=2, after=2)
            r_row = p_row.add_run("   |   ".join(row))
            _font(r_row, size=10.5, color=COLOR_BODY)

    # ─────────────────────────────────────────────────────────────
    # 5. WORK EXPERIENCE
    # ─────────────────────────────────────────────────────────────
    experiences = data.get("work_experience", [])
    if experiences:
        _section_heading(doc, "Work Experience")
        for exp in experiences:
            title    = (exp.get("title",    "") or "").strip()
            company  = (exp.get("company",  "") or "").strip()
            location = (exp.get("location", "") or "").strip()
            start    = (exp.get("start_date", "") or "").strip()
            end      = (exp.get("end_date",   "Present") or "Present").strip()

            # "Software Engineer  ·  Company Name" on left, "Jan 2022 – Present  |  City" right
            left_text  = f"{title}  ·  {company}" if company else title
            date_part  = f"{start} – {end}" if start else end
            right_text = f"{date_part}  |  {location}" if location else date_part

            _two_col_line(doc, left_text, right_text)

            for bullet in exp.get("bullets", []):
                if bullet and bullet.strip():
                    _bullet_point(doc, bullet)

    # ─────────────────────────────────────────────────────────────
    # 6. PROJECTS
    # ─────────────────────────────────────────────────────────────
    projects = data.get("projects", [])
    if projects:
        _section_heading(doc, "Projects")
        for proj in projects:
            proj_name = (proj.get("name", "") or "").strip()
            stack     = proj.get("tech_stack", []) or []
            stack_str = "  |  ".join([s.strip() for s in stack if s.strip()])

            _two_col_line(doc, proj_name, stack_str, left_size=11, right_size=10)

            for bullet in proj.get("bullets", []):
                if bullet and bullet.strip():
                    _bullet_point(doc, bullet)

    # ─────────────────────────────────────────────────────────────
    # 7. EDUCATION
    # ─────────────────────────────────────────────────────────────
    educations = data.get("education", [])
    if educations:
        _section_heading(doc, "Education")
        for edu in educations:
            degree      = (edu.get("degree",      "") or "").strip()
            institution = (edu.get("institution", "") or "").strip()
            location    = (edu.get("location",    "") or "").strip()
            grad        = (edu.get("graduation",  "") or "").strip()
            gpa         = (edu.get("gpa",         "") or "").strip()
            honors      = (edu.get("honors",      "") or "").strip()

            left_text  = f"{degree}  ·  {institution}" if institution else degree
            right_parts = [p for p in [grad, location] if p]
            right_text  = "  |  ".join(right_parts)

            _two_col_line(doc, left_text, right_text)

            detail_parts = []
            if gpa:
                detail_parts.append(f"GPA: {gpa}")
            if honors:
                detail_parts.append(honors)
            if detail_parts:
                p_det = doc.add_paragraph()
                _para_spacing(p_det, before=0, after=2)
                p_det.paragraph_format.left_indent = Inches(0.1)
                r_det = p_det.add_run("  |  ".join(detail_parts))
                _font(r_det, size=10, italic=True, color=COLOR_MUTED)

    # ─────────────────────────────────────────────────────────────
    # 8. CERTIFICATIONS
    # ─────────────────────────────────────────────────────────────
    certs = [c.strip() for c in data.get("certifications", []) if c.strip()]
    if certs:
        _section_heading(doc, "Certifications")
        for cert in certs:
            _bullet_point(doc, cert)

    # ─────────────────────────────────────────────────────────────
    # Serialize to bytes
    # ─────────────────────────────────────────────────────────────
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()