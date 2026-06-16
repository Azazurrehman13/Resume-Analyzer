import { useState, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, FileText, Zap, Shield, Brain, TrendingUp, X, AlertCircle } from 'lucide-react'
import { uploadResume, readSSE } from '../utils/api'
import ProgressPanel from '../components/ProgressPanel'

const FEATURES = [
  { icon: <Brain size={18} />, title: 'Deep Analysis', desc: 'Summary, skills, strengths & weaknesses powered by AI' },
  { icon: <Shield size={18} />, title: 'ATS Scoring', desc: 'Check your resume against applicant tracking systems' },
  { icon: <TrendingUp size={18} />, title: 'Job Matching', desc: 'Compare your profile to any job description' },
  { icon: <Zap size={18} />, title: 'Interview Prep', desc: '15 tailored interview questions from your resume' },
]

export default function HomePage() {
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [completedSteps, setCompletedSteps] = useState([])
  const [currentStep, setCurrentStep] = useState(null)
  const [messages, setMessages] = useState([])
  const [error, setError] = useState(null)

  const handleFile = useCallback((f) => {
    const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    const extOk = f.name.match(/\.(pdf|docx|txt)$/i)
    if (!extOk) {
      setError('Please upload a PDF, DOCX, or TXT file.')
      return
    }
    setError(null)
    setFile(f)
  }, [])

  const onDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files[0]
    if (f) handleFile(f)
  }, [handleFile])

  const onInputChange = (e) => {
    const f = e.target.files[0]
    if (f) handleFile(f)
  }

  const handleAnalyze = async () => {
    if (!file) return
    setError(null)
    setUploading(true)
    setMessages([])
    setCompletedSteps([])

    try {
      const { analysis_id } = await uploadResume(file)
      setUploading(false)
      setStreaming(true)

      const res = await fetch(`/api/analyze/${analysis_id}/stream`)
      await readSSE(res, {
        onProgress: (data) => {
          if (data.step) setCurrentStep(data.step)
          if (data.message) setMessages(prev => [...prev, data.message])
          if (data.message?.includes('✓')) {
            setCompletedSteps(prev => [...prev, data.step])
          }
        },
        onDone: () => {
          setStreaming(false)
          navigate(`/analysis/${analysis_id}`)
        },
        onError: (data) => {
          setError(`Analysis error: ${data.error}`)
          setStreaming(false)
        },
      })
    } catch (err) {
      setError(err.message)
      setUploading(false)
      setStreaming(false)
    }
  }

  const isLoading = uploading || streaming

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '60px 24px' }}>
      {/* Hero */}
      <div style={{ textAlign: 'center', marginBottom: 56 }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 16px',
          borderRadius: 100,
          background: 'var(--accent-glow)',
          border: '1px solid rgba(124, 106, 247, 0.25)',
          marginBottom: 20,
        }}>
          <Zap size={13} color="var(--accent-2)" />
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-2)', fontFamily: 'var(--font-display)', letterSpacing: '0.05em' }}>
            POWERED BY AI
          </span>
        </div>

        <h1 style={{
          fontSize: 'clamp(36px, 6vw, 64px)',
          fontWeight: 800,
          letterSpacing: '-2px',
          marginBottom: 16,
          lineHeight: 1.05,
        }}>
          Your resume,{' '}
          <span style={{
            background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>
            analyzed in seconds
          </span>
        </h1>

        <p style={{ fontSize: 17, color: 'var(--text-muted)', maxWidth: 520, margin: '0 auto', lineHeight: 1.7 }}>
          Upload your resume and get instant AI-powered insights: ATS score, skill gaps, interview prep, and actionable improvement suggestions.
        </p>
      </div>

      {/* Upload zone or progress */}
      {!isLoading ? (
        <div style={{ maxWidth: 560, margin: '0 auto', marginBottom: 64 }}>
          {/* Drop zone */}
          <div
            onClick={() => !file && inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            style={{
              border: `2px dashed ${dragOver ? 'var(--accent)' : file ? 'var(--green)' : 'var(--border-accent)'}`,
              borderRadius: 18,
              padding: '48px 32px',
              textAlign: 'center',
              cursor: file ? 'default' : 'pointer',
              background: dragOver ? 'var(--accent-glow)' : file ? 'var(--green-bg)' : 'var(--bg-card)',
              transition: 'all 0.2s',
              position: 'relative',
            }}
          >
            {file ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                <FileText size={28} color="var(--green)" />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600, color: 'var(--green)', fontFamily: 'var(--font-display)' }}>
                    {file.name}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {(file.size / 1024).toFixed(1)} KB — ready to analyze
                  </div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); setFile(null) }}
                  style={{
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    borderRadius: 6,
                    padding: 4,
                    marginLeft: 8,
                    display: 'flex',
                    transition: 'color 0.2s',
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <Upload size={36} color="var(--text-muted)" style={{ marginBottom: 16 }} />
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, marginBottom: 8 }}>
                  Drop your resume here
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 12 }}>
                  or click to browse files
                </div>
                <div style={{
                  display: 'inline-flex',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--text-muted)',
                }}>
                  {['PDF', 'DOCX', 'TXT'].map(ext => (
                    <span key={ext} style={{
                      padding: '2px 8px',
                      borderRadius: 4,
                      background: 'var(--bg-card-2)',
                      border: '1px solid var(--border)',
                    }}>
                      {ext}
                    </span>
                  ))}
                </div>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={onInputChange}
              style={{ display: 'none' }}
            />
          </div>

          {error && (
            <div style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 8,
              background: 'var(--red-bg)',
              border: '1px solid rgba(248,113,113,0.2)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: 'var(--red)',
            }}>
              <AlertCircle size={15} />
              {error}
            </div>
          )}

          <button
            className="btn btn-primary"
            onClick={handleAnalyze}
            disabled={!file}
            style={{
              width: '100%',
              marginTop: 16,
              padding: '14px 24px',
              fontSize: 15,
              justifyContent: 'center',
              opacity: file ? 1 : 0.4,
              cursor: file ? 'pointer' : 'not-allowed',
            }}
          >
            <Zap size={16} />
            Analyze Resume
          </button>
        </div>
      ) : (
        <div style={{ marginBottom: 64 }}>
          {uploading && (
            <div style={{ textAlign: 'center', marginBottom: 24, color: 'var(--text-muted)' }}>
              Uploading {file?.name}...
            </div>
          )}
          <ProgressPanel
            completedSteps={completedSteps}
            currentStep={currentStep}
            messages={messages}
          />
        </div>
      )}

      {/* Features grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 16,
      }}>
        {FEATURES.map((f) => (
          <div key={f.title} className="card" style={{ gap: 12 }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'var(--accent-glow)',
              border: '1px solid rgba(124,106,247,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-2)',
              marginBottom: 8,
            }}>
              {f.icon}
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
              {f.title}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {f.desc}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
