import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../lib/api'

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async () => {
    setLoading(true); setError('')
    try {
      const data = await authAPI.login(email, password)
      localStorage.setItem('token', data.access_token)
      navigate('/dashboard')
    } catch {
      setError('Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center" style={{background:'#051424'}}>
      <div className="fixed inset-0 z-0 opacity-20 pointer-events-none dot-bg" />

      <header className="fixed top-0 w-full border-b border-[#1e293b] flex items-center justify-center h-16 px-4 z-50" style={{background:'#0f1117'}}>
        <div className="flex items-center space-x-2">
          <span className="material-symbols-outlined" style={{color:'#4f46e5'}}>candlestick_chart</span>
          <h1 className="text-xl font-bold text-white uppercase tracking-widest">QuantLens</h1>
        </div>
      </header>

      <main className="z-10 w-full max-w-md px-6 mt-16">
        <div className="terminal-card p-8 flex flex-col space-y-6">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center justify-center p-2 mb-4" style={{background:'rgba(79,70,229,0.1)', border:'1px solid #1e293b'}}>
              <span className="material-symbols-outlined" style={{color:'#4f46e5', fontVariationSettings:"'FILL' 1"}}>candlestick_chart</span>
            </div>
            <h2 className="text-2xl font-semibold text-white">Welcome Back</h2>
            <p className="text-xs uppercase tracking-widest" style={{color:'#64748b'}}>Intelligent portfolio risk analysis</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label-caps">Email Address</label>
              <input className="input-terminal" placeholder="name@firm.com" type="email"
                value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="label-caps" style={{marginBottom:0}}>Security Code</label>
              </div>
              <input className="input-terminal" placeholder="••••••••" type="password"
                value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()} />
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button className="btn-primary" onClick={handleLogin} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>

          <div className="pt-4 border-t border-[#1e293b] text-center">
            <p className="text-sm" style={{color:'#64748b'}}>
              Don't have an account?{' '}
              <Link to="/register" className="font-medium hover:underline" style={{color:'#4f46e5'}}>Register</Link>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="terminal-card p-4 border-l-2 border-l-indigo-500">
            <p className="label-caps mb-1">Status</p>
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500" style={{boxShadow:'0 0 8px rgba(16,185,129,0.4)'}} />
              <span className="font-mono text-xs text-white">Systems Nominal</span>
            </div>
          </div>
          <div className="terminal-card p-4 border-l-2" style={{borderLeftColor:'#3f465c'}}>
            <p className="label-caps mb-1">Encryption</p>
            <div className="flex items-center space-x-2">
              <span className="material-symbols-outlined text-sm" style={{fontSize:'14px',color:'#c7c4d8'}}>lock</span>
              <span className="font-mono text-xs text-white">AES-256 Valid</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="fixed bottom-0 w-full flex justify-between items-center px-8 py-4">
        <p className="text-xs uppercase tracking-wider" style={{color:'#475569'}}>© 2025 QuantLens</p>
        <div className="flex space-x-4">
          {['Privacy Policy','Terms','Support'].map(t => (
            <a key={t} className="text-xs uppercase tracking-wider hover:text-white transition-colors" style={{color:'#475569'}} href="#">{t}</a>
          ))}
        </div>
      </footer>
    </div>
  )
}