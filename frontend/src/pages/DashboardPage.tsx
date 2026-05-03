import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { portfolioAPI, authAPI } from '../lib/api'

interface Portfolio { id: number; name: string; description: string }

export default function DashboardPage() {
  const navigate = useNavigate()
  const [portfolios, setPortfolios] = useState<Portfolio[]>([])
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [userName, setUserName] = useState('')

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) { navigate('/login'); return }
    authAPI.me().then(res => setUserName(res.data.name)).catch(() => {})
    portfolioAPI.getAll().then(res => setPortfolios(res.data)).catch(() => navigate('/login'))
  }, [])

  const createPortfolio = async () => {
    if (!newName.trim()) return
    setCreating(true)
    try {
      const res = await portfolioAPI.create({ name: newName })
      setPortfolios([...portfolios, res.data])
      setNewName('')
    } finally { setCreating(false) }
  }

  const signOut = () => { localStorage.removeItem('token'); navigate('/login') }

  return (
    <div className="min-h-screen" style={{background:'#051424'}}>
      <div className="fixed inset-0 z-0 opacity-10 pointer-events-none dot-bg" />

      {/* Navbar */}
      <header className="fixed top-0 w-full border-b border-[#1e293b] z-50 flex items-center justify-between px-8 h-16" style={{background:'#0f1117'}}>
        <div className="flex items-center space-x-2">
          <span className="material-symbols-outlined" style={{color:'#4f46e5'}}>candlestick_chart</span>
          <span className="text-xl font-bold text-white uppercase tracking-widest">QuantLens</span>
        </div>
        <div className="flex items-center gap-4">
          {userName && <span className="text-xs uppercase tracking-wider" style={{color:'#64748b'}}>{userName}</span>}
          <button onClick={signOut} className="text-xs uppercase tracking-wider px-3 py-1 border border-[#1e293b] hover:border-indigo-500 transition-colors" style={{color:'#64748b'}}>
            Sign Out
          </button>
        </div>
      </header>

      <main className="pt-24 pb-16 px-8 max-w-5xl mx-auto relative z-10">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-white">My Portfolios</h1>
          <p className="text-sm mt-1" style={{color:'#64748b'}}>Select a portfolio to view holdings and risk analytics</p>
        </div>

        {/* Create portfolio */}
        <div className="terminal-card p-4 mb-8 flex gap-3 items-center">
          <span className="label-caps" style={{marginBottom:0, whiteSpace:'nowrap'}}>New Portfolio</span>
          <input className="input-terminal flex-1" style={{padding:'8px 12px'}} placeholder="e.g. Growth Portfolio"
            value={newName} onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && createPortfolio()} />
          <button className="btn-primary" style={{width:'auto', padding:'8px 20px', whiteSpace:'nowrap'}}
            onClick={createPortfolio} disabled={creating}>
            {creating ? '...' : '+ Create'}
          </button>
        </div>

        {/* Portfolio grid */}
        {portfolios.length === 0 ? (
          <div className="terminal-card p-16 text-center">
            <span className="material-symbols-outlined text-5xl mb-4 block" style={{color:'#1e293b'}}>folder_open</span>
            <p className="text-sm uppercase tracking-wider" style={{color:'#475569'}}>No portfolios yet. Create one above.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {portfolios.map(p => (
              <div key={p.id} className="terminal-card p-6 cursor-pointer hover:border-indigo-500 transition-all duration-200 group"
                onClick={() => navigate(`/portfolio/${p.id}`)}>
                <div className="flex items-start justify-between mb-4">
                  <span className="material-symbols-outlined" style={{color:'#4f46e5'}}>account_balance</span>
                  <span className="material-symbols-outlined text-sm group-hover:text-indigo-400 transition-colors" style={{color:'#1e293b', fontSize:'16px'}}>arrow_forward</span>
                </div>
                <h3 className="font-semibold text-white mb-1">{p.name}</h3>
                {p.description && <p className="text-xs" style={{color:'#64748b'}}>{p.description}</p>}
                <div className="mt-4 pt-4 border-t border-[#1e293b]">
                  <p className="text-xs uppercase tracking-wider" style={{color:'#475569'}}>Click to view holdings →</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}