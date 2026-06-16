import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  FileText, Shield, Briefcase, MessageSquare, Sparkles,
  CheckCircle2, XCircle, AlertTriangle, ChevronRight,
  Loader2, ArrowLeft, BookOpen, Star, Download,
  FileDown, Wand2, CheckCheck,
} from 'lucide-react'
import {
  getAnalysis, startJobMatch, startInterviewQuestions,
  startImprove, startEnhance, downloadEnhancedResume, readSSE,
} from '../utils/api'
import ScoreRing from '../components/ScoreRing'
import SkillsChart from '../components/SkillsChart'

const TABS = [
  { id: 'overview',  label: 'Overview',   icon: <FileText size={15} /> },
  { id: 'ats',       label: 'ATS Score',  icon: <Shield size={15} /> },
  { id: 'match',     label: 'Job Match',  icon: <Briefcase size={15} /> },
  { id: 'interview', label: 'Interview',  icon: <MessageSquare size={15} /> },
  { id: 'coach',     label: 'AI Coach',   icon: <Sparkles size={15} /> },
]

export default function AnalysisPage() {
  const { id }       = useParams()
  const navigate     = useNavigate()
  const [analysis, setAnalysis]         = useState(null)
  const [loading, setLoading]           = useState(true)
  const [activeTab, setActiveTab]       = useState('overview')
  const [error, setError]               = useState(null)

  // Job match
  const [jobDesc, setJobDesc]           = useState('')
  const [matchLoading, setMatchLoading] = useState(false)

  // Interview
  const [jobRole, setJobRole]           = useState('')
  const [interviewLoading, setInterviewLoading] = useState(false)

  // Coach
  const [coachLoading, setCoachLoading] = useState(false)

  // Enhance + download
  const [enhanceStatus, setEnhanceStatus]   = useState('idle')
  // 'idle' | 'loading' | 'ready' | 'downloading' | 'error'
  const [enhanceMessage, setEnhanceMessage] = useState('')
  const [enhanceError, setEnhanceError]     = useState('')

  useEffect(() => {
    getAnalysis(id)
      .then(data => {
        setAnalysis(data)
        // If enhanced resume was already generated in a previous session, show ready state
        if (data.has_enhanced_resume) setEnhanceStatus('ready')
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [id])

  const refreshAnalysis = async () => {
    const updated = await getAnalysis(id)
    setAnalysis(updated)
    return updated
  }

  const handleJobMatch = async () => {
    if (!jobDesc.trim()) return
    setMatchLoading(true)
    try {
      const res = await startJobMatch(parseInt(id), jobDesc)
      await readSSE(res, {
        onDone:  async () => { await refreshAnalysis(); setMatchLoading(false) },
        onError: (e)  => { setError(e.error); setMatchLoading(false) },
      })
    } catch (e) {
      setError(e.message)
      setMatchLoading(false)
    }
  }

  const handleInterview = async () => {
    setInterviewLoading(true)
    try {
      const res = await startInterviewQuestions(parseInt(id), jobRole)
      await readSSE(res, {
        onDone:  async () => { await refreshAnalysis(); setInterviewLoading(false) },
        onError: (e)  => { setError(e.error); setInterviewLoading(false) },
      })
    } catch (e) {
      setError(e.message)
      setInterviewLoading(false)
    }
  }

  const handleCoach = async () => {
    setCoachLoading(true)
    try {
      const res = await startImprove(parseInt(id))
      await readSSE(res, {
        onDone:  async () => { await refreshAnalysis(); setCoachLoading(false) },
        onError: (e)  => { setError(e.error); setCoachLoading(false) },
      })
    } catch (e) {
      setError(e.message)
      setCoachLoading(false)
    }
  }

  // ── Enhanced resume handlers ─────────────────────────────────

  const handleEnhance = async () => {
    setEnhanceStatus('loading')
    setEnhanceMessage('Starting AI rewrite...')
    setEnhanceError('')
    try {
      const res = await startEnhance(parseInt(id))
      await readSSE(res, {
        onProgress: (d) => setEnhanceMessage(d.message || 'Processing...'),
        onDone: async (d) => {
          await refreshAnalysis()
          setEnhanceStatus('ready')
          setEnhanceMessage(`Enhanced resume ready for ${d.candidate_name || 'download'}`)
        },
        onError: (e) => {
          setEnhanceStatus('error')
          setEnhanceError(e.error || 'Enhancement failed. Please try again.')
        },
      })
    } catch (e) {
      setEnhanceStatus('error')
      setEnhanceError(e.message)
    }
  }

  const handleDownload = async () => {
    setEnhanceStatus('downloading')
    try {
      await downloadEnhancedResume(parseInt(id))
      setEnhanceStatus('ready')
    } catch (e) {
      setEnhanceStatus('error')
      setEnhanceError(e.message)
    }
  }

  if (loading) return <PageLoader />
  if (error)   return <PageError message={error} />
  if (!analysis) return null

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 24px' }}>

      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{ marginBottom: 32, display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          className="btn btn-ghost"
          onClick={() => navigate('/')}
          style={{ padding: '8px 12px' }}
        >
          <ArrowLeft size={15} />
        </button>
        <div>
          <h1 style={{ fontSize: 22, marginBottom: 4 }}>{analysis.filename}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Analyzed {new Date(analysis.created_at).toLocaleString()}
          </p>
        </div>
      </div>

      {/* ── Scores row ─────────────────────────────────────────── */}
      <div className="card" style={{
        marginBottom: 24,
        display: 'flex', gap: 32, flexWrap: 'wrap',
        alignItems: 'center', justifyContent: 'center',
      }}>
        {analysis.ats_score != null && (
          <ScoreRing score={analysis.ats_score} label="ATS Score" />
        )}
        {analysis.match_score != null && (
          <ScoreRing score={analysis.match_score} label="Job Match" />
        )}
        {analysis.experience_years != null && (
          <div style={{ textAlign: 'center' }}>
            <div style={{
              fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 36,
              color: 'var(--accent-2)',
            }}>
              {analysis.experience_years}
            </div>
            <div style={{
              fontSize: 12, color: 'var(--text-muted)',
              fontFamily: 'var(--font-display)', fontWeight: 600,
              textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4,
            }}>
              Yrs Experience
            </div>
          </div>
        )}
      </div>

      {/* ── Tabs ───────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', gap: 4, marginBottom: 24,
        borderBottom: '1px solid var(--border)', paddingBottom: 0,
      }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '10px 16px',
              borderRadius: '10px 10px 0 0',
              fontSize: 13,
              fontFamily: 'var(--font-display)',
              fontWeight: activeTab === tab.id ? 600 : 400,
              color: activeTab === tab.id ? 'var(--accent-2)' : 'var(--text-muted)',
              background: activeTab === tab.id ? 'var(--accent-glow)' : 'transparent',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
              transition: 'all 0.2s',
            }}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab content ────────────────────────────────────────── */}
      <div>
        {activeTab === 'overview'  && <OverviewTab  analysis={analysis} />}
        {activeTab === 'ats'       && <ATSTab       analysis={analysis} />}
        {activeTab === 'match'     && (
          <MatchTab
            analysis={analysis}
            jobDesc={jobDesc} setJobDesc={setJobDesc}
            loading={matchLoading} onRun={handleJobMatch}
          />
        )}
        {activeTab === 'interview' && (
          <InterviewTab
            analysis={analysis}
            jobRole={jobRole} setJobRole={setJobRole}
            loading={interviewLoading} onRun={handleInterview}
          />
        )}
        {activeTab === 'coach' && (
          <CoachTab
            analysis={analysis}
            coachLoading={coachLoading}
            onRunCoach={handleCoach}
            enhanceStatus={enhanceStatus}
            enhanceMessage={enhanceMessage}
            enhanceError={enhanceError}
            onEnhance={handleEnhance}
            onDownload={handleDownload}
          />
        )}
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// Tab: Overview
// ─────────────────────────────────────────────────────────────────
function OverviewTab({ analysis }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
      <div className="card" style={{ gridColumn: '1/-1' }}>
        <SectionHeader icon={<FileText size={16} />} title="Professional Summary" />
        <p style={{ color: 'var(--text-dim)', lineHeight: 1.8, marginTop: 12 }}>
          {analysis.summary || 'Summary not available.'}
        </p>
        {analysis.education && (
          <div style={{
            marginTop: 12, padding: '8px 14px', borderRadius: 8,
            background: 'var(--bg-card-2)', border: '1px solid var(--border)',
            fontSize: 13, color: 'var(--text-muted)',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <BookOpen size={14} />
            {analysis.education}
          </div>
        )}
      </div>

      <div className="card">
        <SectionHeader icon={<Star size={16} />} title="Skills" />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {(analysis.skills || []).map(s => (
            <span key={s} className="tag">{s}</span>
          ))}
        </div>
      </div>

      <div className="card">
        <SectionHeader icon={<Star size={16} />} title="Skill Profile" />
        <div style={{ marginTop: 8 }}>
          <SkillsChart skills={analysis.skills || []} />
        </div>
      </div>

      <div className="card">
        <SectionHeader icon={<CheckCircle2 size={16} color="var(--green)" />} title="Strengths" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {(analysis.strengths || []).map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <ChevronRight size={14} color="var(--green)" style={{ marginTop: 4, flexShrink: 0 }} />
              <span style={{ fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.6 }}>{s}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <SectionHeader icon={<AlertTriangle size={16} color="var(--yellow)" />} title="Areas to Improve" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {(analysis.weaknesses || []).map((w, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <ChevronRight size={14} color="var(--yellow)" style={{ marginTop: 4, flexShrink: 0 }} />
              <span style={{ fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.6 }}>{w}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// Tab: ATS Score
// ─────────────────────────────────────────────────────────────────
function ATSTab({ analysis }) {
  if (analysis.ats_score == null) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '40px 24px', color: 'var(--text-muted)' }}>
        ATS analysis not yet available.
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
      <div className="card" style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'center', gap: 32 }}>
        <ScoreRing score={analysis.ats_score} size={140} label="ATS Score" />
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, marginBottom: 8 }}>
            {atsLabel(analysis.ats_score)}
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, maxWidth: 400, lineHeight: 1.7 }}>
            {atsDescription(analysis.ats_score)}
          </p>
        </div>
      </div>

      <div className="card">
        <SectionHeader icon={<FileText size={16} />} title="Score Breakdown" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {(analysis.ats_reasons || []).map((r, i) => (
            <div key={i} style={{
              padding: '10px 14px', borderRadius: 8,
              background: 'var(--bg-card-2)', border: '1px solid var(--border)',
              fontSize: 13, color: 'var(--text-dim)', lineHeight: 1.6,
            }}>
              {r}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <SectionHeader icon={<Sparkles size={16} color="var(--accent-2)" />} title="Suggestions" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {(analysis.ats_suggestions || []).map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <div style={{
                width: 20, height: 20, borderRadius: '50%',
                background: 'var(--accent-glow)',
                border: '1px solid rgba(124,106,247,0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 700, color: 'var(--accent-2)',
                flexShrink: 0, marginTop: 2,
              }}>
                {i + 1}
              </div>
              <span style={{ fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.6 }}>{s}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// Tab: Job Match
// ─────────────────────────────────────────────────────────────────
function MatchTab({ analysis, jobDesc, setJobDesc, loading, onRun }) {
  const hasResult = analysis.match_score != null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <SectionHeader icon={<Briefcase size={16} />} title="Paste Job Description" />
        <textarea
          value={jobDesc}
          onChange={e => setJobDesc(e.target.value)}
          placeholder="Paste the full job description here — responsibilities, requirements, qualifications..."
          rows={8}
          style={{
            width: '100%', marginTop: 12, padding: '12px 14px', borderRadius: 8,
            background: 'var(--bg-card-2)', border: '1px solid var(--border)',
            color: 'var(--text)', fontSize: 14, resize: 'vertical',
            outline: 'none', lineHeight: 1.7,
          }}
        />
        <button
          className="btn btn-primary"
          onClick={onRun}
          disabled={!jobDesc.trim() || loading}
          style={{ marginTop: 12, opacity: loading ? 0.7 : 1 }}
        >
          {loading
            ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
            : <Briefcase size={15} />}
          {loading ? 'Matching...' : hasResult ? 'Re-run Match' : 'Run Job Match'}
        </button>
      </div>

      {hasResult && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div className="card" style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'center', gap: 32 }}>
            <ScoreRing score={analysis.match_score} size={130} label="Match Score" />
            <p style={{ color: 'var(--text-dim)', fontSize: 14, maxWidth: 500, lineHeight: 1.8 }}>
              {analysis.match_summary}
            </p>
          </div>
          <div className="card">
            <SectionHeader icon={<CheckCircle2 size={16} color="var(--green)" />} title="Matched Skills" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {(analysis.matched_skills || []).map(s => (
                <span key={s} className="tag" style={{ color: 'var(--green)', borderColor: 'rgba(52,211,153,0.3)', background: 'var(--green-bg)' }}>{s}</span>
              ))}
            </div>
          </div>
          <div className="card">
            <SectionHeader icon={<XCircle size={16} color="var(--red)" />} title="Missing Skills" />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {(analysis.missing_skills || []).map(s => (
                <span key={s} className="tag" style={{ color: 'var(--red)', borderColor: 'rgba(248,113,113,0.3)', background: 'var(--red-bg)' }}>{s}</span>
              ))}
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// Tab: Interview Questions
// ─────────────────────────────────────────────────────────────────
function InterviewTab({ analysis, jobRole, setJobRole, loading, onRun }) {
  const questions = analysis.interview_questions || []
  const CATEGORY_COLORS = {
    Technical:        'var(--accent-2)',
    Behavioral:       'var(--yellow)',
    Experience:       'var(--green)',
    'Problem Solving':'var(--red)',
    'Culture Fit':    '#f0abfc',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <SectionHeader icon={<MessageSquare size={16} />} title="Generate Interview Questions" />
        <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <input
            value={jobRole}
            onChange={e => setJobRole(e.target.value)}
            placeholder="Optional: target job role (e.g. Senior Frontend Engineer)"
            style={{
              flex: 1, minWidth: 200,
              padding: '10px 14px', borderRadius: 8,
              background: 'var(--bg-card-2)', border: '1px solid var(--border)',
              color: 'var(--text)', fontSize: 14, outline: 'none',
            }}
          />
          <button
            className="btn btn-primary"
            onClick={onRun}
            disabled={loading}
            style={{ opacity: loading ? 0.7 : 1 }}
          >
            {loading
              ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
              : <MessageSquare size={15} />}
            {loading ? 'Generating...' : questions.length > 0 ? 'Regenerate' : 'Generate 15 Questions'}
          </button>
        </div>
      </div>

      {questions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {questions.map((q, i) => (
            <div key={i} className="card" style={{ padding: '16px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{
                  fontSize: 11, fontWeight: 700,
                  fontFamily: 'var(--font-display)', letterSpacing: '0.06em',
                  color: CATEGORY_COLORS[q.category] || 'var(--text-muted)',
                  background: 'var(--bg-card-2)', padding: '2px 10px', borderRadius: 100,
                  border: `1px solid ${CATEGORY_COLORS[q.category] || 'var(--border)'}22`,
                }}>
                  {q.category}
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>Q{i + 1}</span>
              </div>
              <p style={{ fontSize: 15, fontWeight: 500, marginBottom: 10, lineHeight: 1.6, color: 'var(--text)' }}>
                {q.question}
              </p>
              <div style={{
                padding: '8px 12px', borderRadius: 6, background: 'var(--bg-card-2)',
                fontSize: 12, color: 'var(--text-muted)',
                display: 'flex', gap: 6, alignItems: 'flex-start',
              }}>
                <Sparkles size={12} color="var(--accent)" style={{ marginTop: 1, flexShrink: 0 }} />
                <span>{q.tip}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// Tab: AI Coach + Enhanced Resume Download
// ─────────────────────────────────────────────────────────────────
function CoachTab({
  analysis,
  coachLoading,
  onRunCoach,
  enhanceStatus,
  enhanceMessage,
  enhanceError,
  onEnhance,
  onDownload,
}) {
  const suggestions = analysis.improvement_suggestions || []

  const PRIORITY_STYLE = {
    high:   { color: 'var(--red)',    bg: 'var(--red-bg)',    border: 'rgba(248,113,113,0.25)' },
    medium: { color: 'var(--yellow)', bg: 'var(--yellow-bg)', border: 'rgba(251,191,36,0.25)'  },
    low:    { color: 'var(--green)',  bg: 'var(--green-bg)',  border: 'rgba(52,211,153,0.25)'  },
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── 1. AI Coach card ──────────────────────────────────── */}
      <div className="card">
        <SectionHeader icon={<Sparkles size={16} color="var(--accent-2)" />} title="AI Resume Coach" />
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 8, marginBottom: 12, lineHeight: 1.7 }}>
          Get specific, actionable suggestions to make your resume stand out.
          The coach analyzes your resume in detail and provides prioritized recommendations.
        </p>
        <button
          className="btn btn-primary"
          onClick={onRunCoach}
          disabled={coachLoading}
          style={{ opacity: coachLoading ? 0.7 : 1 }}
        >
          {coachLoading
            ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
            : <Sparkles size={15} />}
          {coachLoading ? 'Coaching...' : suggestions.length > 0 ? 'Run Again' : 'Get Coaching Feedback'}
        </button>
      </div>

      {/* ── 2. Coach suggestion cards ─────────────────────────── */}
      {suggestions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {suggestions.map((s, i) => {
            const st = PRIORITY_STYLE[s.priority?.toLowerCase()] || PRIORITY_STYLE.low
            return (
              <div key={i} className="card" style={{ padding: '16px 20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>
                    {s.area}
                  </div>
                  <span style={{
                    fontSize: 10, fontWeight: 700,
                    fontFamily: 'var(--font-display)', letterSpacing: '0.08em',
                    textTransform: 'uppercase', padding: '2px 10px', borderRadius: 100,
                    color: st.color, background: st.bg, border: `1px solid ${st.border}`,
                  }}>
                    {s.priority}
                  </span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.7 }}>
                  {s.suggestion}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {/* ── 3. Enhanced Resume Download card ─────────────────── */}
      <EnhanceDownloadCard
        suggestions={suggestions}
        status={enhanceStatus}
        message={enhanceMessage}
        errorMsg={enhanceError}
        onEnhance={onEnhance}
        onDownload={onDownload}
      />

      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// EnhanceDownloadCard — the new component
// ─────────────────────────────────────────────────────────────────
function EnhanceDownloadCard({ suggestions, status, message, errorMsg, onEnhance, onDownload }) {
  const hasCoachData = suggestions.length > 0

  return (
    <div className="card" style={{
      border: '1px solid rgba(124,106,247,0.3)',
      background: 'linear-gradient(135deg, var(--bg-card) 0%, rgba(124,106,247,0.04) 100%)',
      overflow: 'hidden',
      position: 'relative',
    }}>
      {/* Decorative top accent bar */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 3,
        background: 'linear-gradient(90deg, var(--accent), var(--accent-2))',
      }} />

      <div style={{ padding: '4px 0 0' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0,
            background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <FileDown size={22} color="white" />
          </div>
          <div>
            <h3 style={{
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16,
              color: 'var(--text)', marginBottom: 4,
            }}>
              Download ATS-Enhanced Resume
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Claude rewrites your entire resume applying{' '}
              {hasCoachData
                ? <span style={{ color: 'var(--accent-2)', fontWeight: 600 }}>
                    all {suggestions.length} coach suggestions
                  </span>
                : 'ATS best practices'
              }
              {' '}and delivers a polished, keyword-optimized{' '}
              <span style={{ color: 'var(--text)', fontWeight: 500 }}>.docx</span> file.
            </p>
          </div>
        </div>

        {/* What's improved bullets */}
        {status === 'idle' && (
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8,
            marginBottom: 20,
          }}>
            {[
              ['Strong action verbs on every bullet',     '✦'],
              ['Quantified metrics & achievements',       '✦'],
              ['ATS-standard section headers',            '✦'],
              ['Keyword-rich professional summary',       '✦'],
              ['Consistent formatting throughout',        '✦'],
              ['Filler phrases removed',                  '✦'],
            ].map(([text, icon]) => (
              <div key={text} style={{
                display: 'flex', gap: 8, alignItems: 'flex-start',
                padding: '7px 10px', borderRadius: 8,
                background: 'var(--bg-card-2)', border: '1px solid var(--border)',
              }}>
                <span style={{ fontSize: 10, color: 'var(--accent-2)', marginTop: 2, flexShrink: 0 }}>{icon}</span>
                <span style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.5 }}>{text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Progress / status area */}
        {status === 'loading' && (
          <div style={{
            marginBottom: 16, padding: '14px 16px', borderRadius: 10,
            background: 'var(--bg-card-2)', border: '1px solid rgba(124,106,247,0.2)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <Loader2 size={16} color="var(--accent-2)" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }} />
              <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>{message}</span>
            </div>
            {/* Animated progress bar */}
            <div style={{ height: 3, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                background: 'linear-gradient(90deg, var(--accent), var(--accent-2))',
                borderRadius: 999,
                animation: 'indeterminate 1.8s ease-in-out infinite',
              }} />
            </div>
          </div>
        )}

        {status === 'ready' && (
          <div style={{
            marginBottom: 16, padding: '12px 16px', borderRadius: 10,
            background: 'rgba(52,211,153,0.06)', border: '1px solid rgba(52,211,153,0.2)',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <CheckCheck size={16} color="var(--green)" flexShrink={0} />
            <span style={{ fontSize: 13, color: 'var(--green)', fontWeight: 500 }}>
              {message || 'Enhanced resume is ready — click below to download your .docx file.'}
            </span>
          </div>
        )}

        {status === 'downloading' && (
          <div style={{
            marginBottom: 16, padding: '12px 16px', borderRadius: 10,
            background: 'rgba(124,106,247,0.08)', border: '1px solid rgba(124,106,247,0.2)',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <Loader2 size={16} color="var(--accent-2)" style={{ animation: 'spin 1s linear infinite' }} />
            <span style={{ fontSize: 13, color: 'var(--accent-2)' }}>Preparing your download...</span>
          </div>
        )}

        {status === 'error' && (
          <div style={{
            marginBottom: 16, padding: '12px 16px', borderRadius: 10,
            background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)',
            display: 'flex', alignItems: 'flex-start', gap: 10,
          }}>
            <XCircle size={16} color="var(--red)" style={{ marginTop: 1, flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: 'var(--red)', lineHeight: 1.6 }}>
              {errorMsg || 'Something went wrong. Please try again.'}
            </span>
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {/* Generate / Regenerate button */}
          {(status === 'idle' || status === 'error') && (
            <button
              className="btn btn-primary"
              onClick={onEnhance}
              style={{ flex: 1 }}
            >
              <Wand2 size={15} />
              {hasCoachData
                ? `Generate Enhanced Resume (${suggestions.length} suggestions applied)`
                : 'Generate ATS-Enhanced Resume'}
            </button>
          )}

          {/* Regenerate — shown when already ready */}
          {status === 'ready' && (
            <button
              className="btn btn-ghost"
              onClick={onEnhance}
              style={{ fontSize: 13 }}
            >
              <Wand2 size={14} />
              Regenerate
            </button>
          )}

          {/* Download button — shown when ready or after previous download */}
          {status === 'ready' && (
            <button
              className="btn btn-primary"
              onClick={onDownload}
              style={{ flex: 1, gap: 8 }}
            >
              <Download size={15} />
              Download Enhanced Resume (.docx)
            </button>
          )}
        </div>

        {/* Disclaimer */}
        <p style={{ marginTop: 12, fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.6 }}>
          ⚡ Claude rewrites your resume language and structure. Your actual work history,
          companies, degrees, and dates are never changed — only improved in presentation.
        </p>
      </div>

      <style>{`
        @keyframes indeterminate {
          0%   { width: 0%;   margin-left: 0%; }
          50%  { width: 60%;  margin-left: 20%; }
          100% { width: 0%;   margin-left: 100%; }
        }
      `}</style>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────

function SectionHeader({ icon, title }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ color: 'var(--accent-2)' }}>{icon}</div>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>{title}</span>
    </div>
  )
}

function PageLoader() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', gap: 12, color: 'var(--text-muted)' }}>
      <Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} />
      <span>Loading analysis...</span>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

function PageError({ message }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', flexDirection: 'column', gap: 12, color: 'var(--red)' }}>
      <XCircle size={32} />
      <span>{message}</span>
    </div>
  )
}

function atsLabel(score) {
  if (score >= 80) return 'Excellent ATS Compatibility'
  if (score >= 65) return 'Good ATS Compatibility'
  if (score >= 50) return 'Moderate ATS Compatibility'
  return 'Poor ATS Compatibility — Needs Work'
}

function atsDescription(score) {
  if (score >= 80) return 'Your resume is well-optimized for applicant tracking systems. Most recruiters will see your full resume.'
  if (score >= 65) return 'Your resume passes most ATS filters with minor improvements needed.'
  if (score >= 50) return 'Your resume may struggle with some ATS systems. Review the suggestions to improve your score.'
  return 'Your resume is likely being filtered out by ATS systems before reaching human reviewers. Significant improvements needed.'
}