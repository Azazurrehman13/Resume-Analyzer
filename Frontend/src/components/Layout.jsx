import { Link, useLocation } from 'react-router-dom'
import { BrainCircuit, History, Home, Zap } from 'lucide-react'

export default function Layout({ children }) {
  const { pathname } = useLocation()

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <nav style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: 'rgba(10, 10, 15, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--border)',
        padding: '0 24px',
      }}>
        <div style={{
          maxWidth: 1200,
          margin: '0 auto',
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          {/* Logo */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: 'linear-gradient(135deg, var(--accent), var(--accent-2))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <BrainCircuit size={18} color="#fff" />
            </div>
            <span style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 18,
              letterSpacing: '-0.5px',
            }}>
              Resume<span style={{ color: 'var(--accent-2)' }}>IQ</span>
            </span>
          </Link>

          {/* Nav links */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <NavLink to="/" active={pathname === '/'} icon={<Home size={15} />} label="Home" />
            <NavLink to="/history" active={pathname === '/history'} icon={<History size={15} />} label="History" />
          </div>
        </div>
      </nav>

      <main style={{ flex: 1 }}>
        {children}
      </main>

      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '20px 24px',
        textAlign: 'center',
        color: 'var(--text-muted)',
        fontSize: 13,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Zap size={13} color="var(--accent)" />
          <span>ResumeIQ — Powered by Claude AI via LangChain</span>
        </div>
      </footer>
    </div>
  )
}

function NavLink({ to, active, icon, label }) {
  return (
    <Link to={to} style={{
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 14px',
      borderRadius: 8,
      fontSize: 14,
      fontWeight: active ? 600 : 400,
      color: active ? 'var(--accent-2)' : 'var(--text-muted)',
      background: active ? 'var(--accent-glow)' : 'transparent',
      transition: 'all 0.2s',
      fontFamily: 'var(--font-display)',
    }}>
      {icon}
      {label}
    </Link>
  )
}
