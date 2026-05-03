import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../lib/api'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRegister = async () => {
    setLoading(true); setError('')
    try {
      await authAPI.register({ name, email, password })
      const data = await authAPI.login(email, password)
      localStorage.setItem('token', data.access_token)
      navigate('/dashboard')
    } catch {
      setError('Registration failed. Email may already be in use.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center" style={{background:'#051424'}}>
      <div className="fixed inset-0 pointer-events-none -z-10 opacity-10 dot-bg" />

      <header className="fixed top-0 w-full flex items-center justify-center h-16 px-4 z-50 border-b border-[#1e293b]" style={{background:'#0f1117'}}>
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined" style={{color:'#4f46e5'}}>candlestick_chart</span>
          <span className="text-xl font-bold text-white uppercase tracking-widest">QuantLens</span>
        </div>
      </header>

      <main className="flex-grow flex items-center justify-center w-full px-4 pt-16">
        <div className="w-full max-w-md terminal-card p-8" style={{boxShadow:'0 0 20px rgba(79,70,229,0.08)'}}>
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 mb-4" style={{background:'#1c2b3c', border:'1px solid #464555'}}>
              <span className="material-symbols-outlined" style={{color:'#c3c0ff', fontSize:'28px'}}>candlestick_chart</span>
            </div>
            <h1 className="text-2xl font-semibold text-white mb-1">Create Account</h1>
            <p className="text-sm" style={{color:'#bec6e0'}}>Intelligent portfolio risk analysis</p>
          </div>

          <div className="space-y-5">
            <div>
              <label className="label-caps">Full Name</label>
              <input className="input-terminal" placeholder="John Doe" type="text"
                value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div>
              <label className="label-caps">Email Address</label>
              <input className="input-terminal" placeholder="name@company.com" type="email"
                value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label-caps">Password</label>
              <input className="input-terminal" placeholder="••••••••" type="password"
                value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleRegister()} />
              <p className="text-xs font-mono mt-1" style={{color:'#475569'}}>MIN 8 CHARACTERS</p>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <button className="btn-primary" onClick={handleRegister} disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-[#1e293b] text-center">
            <p className="text-sm" style={{color:'#64748b'}}>
              Already have an account?{' '}
              <Link to="/login" className="font-medium hover:underline" style={{color:'#4f46e5'}}>Sign In</Link>
            </p>
          </div>
        </div>
      </main>

      <footer className="fixed bottom-0 w-full flex justify-between items-center px-8 py-4">
        <p className="text-xs uppercase tracking-wider" style={{color:'#475569'}}>© 2025 QuantLens</p>
        <div className="flex gap-4">
          {['Privacy Policy','Terms','Support'].map(t => (
            <a key={t} className="text-xs uppercase tracking-wider hover:text-white transition-colors" style={{color:'#475569'}} href="#">{t}</a>
          ))}
        </div>
      </footer>
    </div>
  )
}