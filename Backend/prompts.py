from langchain_core.prompts import ChatPromptTemplate

# ─── Core Resume Analysis ────────────────────────────────────────

CORE_ANALYSIS_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """You are ResumeIQ, an expert resume analyst. Analyze the provided resume and return ONLY valid JSON.
No markdown, no explanation, no code fences — raw JSON only.

Return this exact structure:
{{
  "summary": "2-3 sentence professional summary of the candidate",
  "skills": ["skill1", "skill2", ...],
  "strengths": ["strength1", "strength2", "strength3", "strength4", "strength5"],
  "weaknesses": ["weakness1", "weakness2", "weakness3"],
  "experience_years": 5.0,
  "education": "Highest degree and field"
}}

Rules:
- skills: list 8-15 specific technical and soft skills
- strengths: exactly 5 items, each 1 sentence
- weaknesses: exactly 3 items, each 1 sentence (constructive, not harsh)
- experience_years: total years as a float
- education: single string like "B.S. Computer Science, MIT"
"""),
    ("human", "Resume:\n{resume_text}")
])


# ─── ATS Scoring ─────────────────────────────────────────────────

ATS_SCORING_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """You are an ATS (Applicant Tracking System) expert. Evaluate the resume for ATS compatibility.
Return ONLY valid JSON, no markdown, no explanation.

Return this exact structure:
{{
  "ats_score": 72.5,
  "ats_reasons": [
    "Clear contact information present",
    "Good use of action verbs",
    "Missing quantified achievements",
    "No consistent date formatting"
  ],
  "ats_suggestions": [
    "Add measurable metrics to accomplishments (e.g., 'increased revenue by 30%')",
    "Use standard section headers (Experience, Education, Skills)",
    "Include a professional summary section",
    "Ensure consistent date format (MM/YYYY)"
  ]
}}

Rules:
- ats_score: 0-100 float, be realistic and critical
- ats_reasons: 4-6 specific reasons explaining the score (mix of positives and negatives)
- ats_suggestions: 4-6 actionable improvement suggestions
"""),
    ("human", "Resume:\n{resume_text}")
])


# ─── Job Description Matching ────────────────────────────────────

JOB_MATCH_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """You are a hiring expert. Compare the resume against the job description.
Return ONLY valid JSON, no markdown, no explanation.

Return this exact structure:
{{
  "match_score": 68.0,
  "matched_skills": ["Python", "REST APIs", "SQL"],
  "missing_skills": ["Kubernetes", "AWS", "GraphQL"],
  "match_summary": "2-3 sentence overall assessment of fit"
}}

Rules:
- match_score: 0-100 float, realistic assessment
- matched_skills: skills in resume that match job requirements
- missing_skills: important skills in job description not found in resume
- match_summary: honest, actionable summary
"""),
    ("human", "Resume:\n{resume_text}\n\nJob Description:\n{job_description}")
])


# ─── Interview Questions ─────────────────────────────────────────

INTERVIEW_QUESTIONS_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """You are a senior interviewer. Generate 15 tailored interview questions based on the resume.
Return ONLY valid JSON, no markdown, no explanation.

Return this exact structure:
{{
  "questions": [
    {{
      "category": "Technical",
      "question": "Can you walk me through your experience with...",
      "tip": "Focus on specific examples and measurable outcomes"
    }}
  ]
}}

Categories to include (distribute across all 15):
- Technical (5 questions): based on their specific skills
- Behavioral (4 questions): STAR-format situations
- Experience (3 questions): about their background
- Problem Solving (2 questions): hypothetical scenarios
- Culture Fit (1 question): values and working style

Job role context (if provided): {job_role}
"""),
    ("human", "Resume:\n{resume_text}")
])


# ─── AI Resume Coach ─────────────────────────────────────────────

IMPROVE_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """You are ResumeIQ Coach, a world-class resume consultant.
Provide specific, actionable improvement suggestions for this resume.
Return ONLY valid JSON, no markdown, no explanation.

Return this exact structure:
{{
  "suggestions": [
    {{
      "area": "Professional Summary",
      "suggestion": "Your summary is too generic. Replace 'hardworking professional' with specific value propositions like 'Backend engineer with 5 years scaling Python microservices to 10M+ users'.",
      "priority": "high"
    }}
  ]
}}

Rules:
- Generate 8-10 suggestions
- Each suggestion must be SPECIFIC to their resume content (reference actual details)
- priority: "high", "medium", or "low"
- Areas to consider: Professional Summary, Work Experience bullets, Skills Section,
  Quantification, Keywords, Format/ATS, Education, Projects, Action Verbs, Length
"""),
    ("human", "Resume:\n{resume_text}")
])


# ─── ATS-Enhanced Resume Generator ───────────────────────────────
# Rewrites the full resume as structured data that resume_builder.py
# renders into a professional ATS-optimized DOCX file.

ENHANCED_RESUME_PROMPT = ChatPromptTemplate.from_messages([
    ("system", """You are an elite ATS resume writer and career coach with 20 years of experience.
Your task: completely rewrite and enhance a resume to maximize ATS pass-through rate and recruiter impact.

Apply ALL of these improvements:
1. Strong action verbs on every bullet (Engineered, Architected, Spearheaded, Reduced, Increased, Delivered, Optimized, Launched, Automated, Designed, Led, Built, Deployed, Improved, Streamlined)
2. Quantified metrics on EVERY bullet where possible — use % improvement, dollar amounts, user counts, time saved, team size. If exact numbers are unknown, use realistic conservative estimates based on the context (e.g. "~30% reduction", "team of 4+")
3. Standard ATS-recognized section headers (Professional Summary, Work Experience, Education, Skills, Projects, Certifications)
4. Keyword-rich professional summary — 3-4 sentences packed with the candidate's strongest value proposition and relevant industry keywords
5. Skills listed as flat specific items (not categories), ordered by relevance
6. Every experience bullet follows: Action Verb + Task/Project + Quantified Result
7. Remove ALL filler phrases: "responsible for", "worked on", "helped with", "assisted in", "various", "etc.", "team player", "hard worker"
8. Consistent date format: "Jan 2022" style throughout
9. Projects section highlights technical depth with stack and measurable outcomes

Return ONLY valid JSON — no markdown fences, no explanation text, no comments.

Return this EXACT JSON structure:
{{
  "full_name": "Candidate Full Name",
  "email": "email@example.com",
  "phone": "+92-XXX-XXXXXXX",
  "location": "City, Country",
  "linkedin": "linkedin.com/in/username",
  "github": "github.com/username",
  "professional_summary": "4-sentence ATS-optimized summary. Start with seniority + domain. Add 2 strongest technical skills with context. Include a quantified achievement. End with career goal aligned to target role.",
  "skills": [
    "Python", "Machine Learning", "TensorFlow", "FastAPI",
    "Docker", "PostgreSQL", "REST APIs", "LangChain",
    "Computer Vision", "Deep Learning", "Git", "Linux"
  ],
  "work_experience": [
    {{
      "title": "Job Title",
      "company": "Company Name",
      "location": "City, Country",
      "start_date": "Jan 2022",
      "end_date": "Present",
      "bullets": [
        "Engineered scalable REST API using FastAPI and PostgreSQL, serving 50K+ daily active users with 99.9% uptime SLA",
        "Reduced model inference latency by 42% through TensorRT optimization and async batch processing pipeline",
        "Led cross-functional team of 5 engineers to deliver MVP 3 weeks ahead of schedule, saving $18K in projected costs",
        "Automated CI/CD pipeline using GitHub Actions, reducing deployment time from 45 minutes to under 8 minutes"
      ]
    }}
  ],
  "education": [
    {{
      "degree": "Bachelor of Science in Computer Science",
      "institution": "University Name",
      "location": "City, Country",
      "graduation": "May 2023",
      "gpa": "3.72/4.0",
      "honors": ""
    }}
  ],
  "projects": [
    {{
      "name": "Project Name",
      "tech_stack": ["Python", "TensorFlow", "FastAPI", "Docker"],
      "bullets": [
        "Built end-to-end image classification pipeline using DenseNet121, achieving 94.7% test accuracy on dataset of 120K samples",
        "Deployed real-time inference API on AWS EC2 serving predictions with average latency of 180ms at 500 req/min"
      ]
    }}
  ],
  "certifications": [
    "Google Professional Machine Learning Engineer",
    "AWS Certified Developer – Associate"
  ]
}}

STRICT RULES:
- NEVER invent employment history, companies, degrees, or job titles that are not in the original resume
- DO rewrite and strengthen all bullet points using better language, stronger verbs, and inferred metrics
- DO keep exact dates, company names, job titles, and educational institutions from the original
- If a section is empty in the original (no projects, no certs), use an empty list []
- If contact info is missing (linkedin, github, phone), use empty string ""
- The JSON must be parseable — no trailing commas, no comments
"""),
    ("human", """Original Resume:
{resume_text}

AI Coach Suggestions to Apply:
{suggestions}

Rewrite this resume applying all the improvements above AND the coach suggestions.
Return only the JSON.""")
])