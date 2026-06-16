import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { History, Trash2, FileText, ExternalLink, AlertCircle } from 'lucide-react'
import { getHistory, deleteAnalysis } from '../utils/api'

export default function HistoryPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const load = async () => {
    try {
      const data = await getHistory()
      setItems(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    setDeleting(id)
    try {
      await deleteAnalysis(id)
      setItems(prev => prev.filter(i => i.id !== id))
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '40px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
        <History size={22} color="var(--accent-2)" />
        <h1 style={{ fontSize: 24, letterSpacing: '-0.5px' }}>Analysis History</h1>
      </div>

      {error && (
        <div style={{
          padding: '10px 14px',
          borderRadius: 8,
          background: 'var(--red-bg)',
          border: '1px solid rgba(248,113,113,0.2)',
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          color: 'var(--red)',
          fontSize: 13,
          marginBottom: 20,
        }}>
          <AlertCircle size={14} />
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
          Loading history...
        </div>
      ) : items.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
          <FileText size={40} color="var(--border-accent)" style={{ marginBottom: 12 }} />
          <p style={{ color: 'var(--text-muted)' }}>No analyses yet. Upload a resume to get started.</p>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/')}
            style={{ marginTop: 16 }}
          >
            Analyze Resume
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map(item => (
            <div
              key={item.id}
              onClick={() => navigate(`/analysis/${item.id}`)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '16px 20px',
                borderRadius: 12,
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = 'var(--accent)'
                e.currentTarget.style.background = 'var(--bg-card-2)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = 'var(--border)'
                e.currentTarget.style.background = 'var(--bg-card)'
              }}
            >
              <div style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: 'var(--accent-glow)',
                border: '1px solid rgba(124,106,247,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <FileText size={18} color="var(--accent-2)" />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  fontSize: 14,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  marginBottom: 4,
                }}>
                  {item.filename}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {new Date(item.created_at).toLocaleDateString('en-US', {
                    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {item.ats_score != null && (
                  <ScorePill label="ATS" score={item.ats_score} />
                )}
                {item.match_score != null && (
                  <ScorePill label="Match" score={item.match_score} />
                )}
                {item.experience_years != null && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', minWidth: 40 }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-dim)' }}>{item.experience_years}y</span>
                    <br />exp
                  </div>
                )}
                <ExternalLink size={14} color="var(--text-muted)" />
              </div>

              <button
                className="btn btn-danger"
                onClick={e => handleDelete(e, item.id)}
                disabled={deleting === item.id}
                style={{ padding: '6px 10px', fontSize: 12, flexShrink: 0 }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ScorePill({ label, score }) {
  const color = score >= 75 ? 'var(--green)' : score >= 50 ? 'var(--yellow)' : 'var(--red)'
  return (
    <div style={{ textAlign: 'center', minWidth: 48 }}>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 16, color }}>
        {Math.round(score)}
      </span>
      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
        {label}
      </div>
    </div>
  )
}
