import os
import tempfile
from pathlib import Path


def extract_text(file_path: str, filename: str) -> str:
    """Extract text from PDF, DOCX, or TXT files."""
    ext = Path(filename).suffix.lower()

    if ext == ".pdf":
        return _extract_pdf(file_path)
    elif ext == ".docx":
        return _extract_docx(file_path)
    elif ext == ".txt":
        return _extract_txt(file_path)
    else:
        raise ValueError(f"Unsupported file type: {ext}. Use PDF, DOCX, or TXT.")


def _extract_pdf(file_path: str) -> str:
    from pypdf import PdfReader
    reader = PdfReader(file_path)
    pages = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            pages.append(text.strip())
    result = "\n\n".join(pages)
    if not result.strip():
        raise ValueError("Could not extract text from PDF. The file may be scanned or image-based.")
    return result


def _extract_docx(file_path: str) -> str:
    from docx import Document
    doc = Document(file_path)
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    result = "\n".join(paragraphs)
    if not result.strip():
        raise ValueError("Could not extract text from DOCX. The file may be empty.")
    return result


def _extract_txt(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        result = f.read()
    if not result.strip():
        raise ValueError("The TXT file appears to be empty.")
    return result
