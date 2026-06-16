import { CheckCircle2, Loader2, Circle } from 'lucide-react'

const STEPS = [
  { id: 'core', label: 'Core Analysis', desc: 'Summary, skills, strengths & weaknesses' },
  { id: 'ats', label: 'ATS Scoring', desc: 'Applicant tracking system compatibility' },
]

export default function ProgressPanel({ completedSteps = [], currentStep = null, messages = [] }) {
  return (
    <div className="card" style={{ maxWidth: 480, margin: '0 auto' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', marginBottom: 20, fontSize: 16 }}>
        Analyzing your resume...
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
        {STEPS.map((step) => {
          const done = completedSteps.includes(step.id)
          const active = currentStep === step.id && !done

          return (
            <div key={step.id} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 16px',
              borderRadius: 10,
              background: done
                ? 'var(--green-bg)'
                : active
                  ? 'var(--accent-glow)'
                  : 'var(--bg-card-2)',
              border: `1px solid ${done ? 'rgba(52,211,153,0.2)' : active ? 'rgba(124,106,247,0.3)' : 'var(--border)'}`,
              transition: 'all 0.3s',
            }}>
              <div>
                {done ? (
                  <CheckCircle2 size={20} color="var(--green)" />
                ) : active ? (
                  <Loader2 size={20} color="var(--accent)" style={{ animation: 'spin 1s linear infinite' }} />
                ) : (
                  <Circle size={20} color="var(--border-accent)" />
                )}
              </div>
              <div>
                <div style={{
                  fontWeight: 600,
                  fontSize: 14,
                  color: done ? 'var(--green)' : active ? 'var(--accent-2)' : 'var(--text-dim)',
                  fontFamily: 'var(--font-display)',
                }}>
                  {step.label}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {step.desc}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {messages.length > 0 && (
        <div style={{
          padding: '10px 14px',
          borderRadius: 8,
          background: 'var(--bg-card-2)',
          border: '1px solid var(--border)',
          fontSize: 13,
          color: 'var(--text-muted)',
          fontStyle: 'italic',
        }}>
          {messages[messages.length - 1]}
        </div>
      )}

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}
