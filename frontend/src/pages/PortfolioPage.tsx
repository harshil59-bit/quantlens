import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { portfolioAPI } from '../lib/api'

interface Holding {
  id: number; ticker: string; company_name: string; sector: string
  quantity: number; avg_buy_price: number; current_price: number
  market_value: number; gain_loss: number; gain_loss_pct: number
}

const SECTOR_COLORS: Record<string, string> = {
  'Technology': '#4f46e5', 'Healthcare': '#059669', 'Finance': '#0284c7',
  'Energy': '#d97706', 'Consumer': '#7c3aed', 'Industrials': '#0891b2',
  'Unknown': '#475569',
}

export default function PortfolioPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const portfolioId = Number(id)

  const [holdings, setHoldings] = useState<Holding[]>([])
  const [loading, setLoading] = useState(true)
  const [ticker, setTicker] = useState('')
  const [quantity, setQuantity] = useState('')
  const [buyPrice, setBuyPrice] = useState('')
  const [adding, setAdding] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [error, setError] = useState('')

  const fetchHoldings = async () => {
    try {
      const res = await portfolioAPI.getHoldings(portfolioId)
      setHoldings(res.data)
    } catch { navigate('/login') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (!localStorage.getItem('token')) { navigate('/login'); return }
    fetchHoldings()
  }, [portfolioId])

  const addHolding = async () => {
    if (!ticker || !quantity || !buyPrice) return
    setAdding(true); setError('')
    try {
      await portfolioAPI.addHolding(portfolioId, {
        ticker: ticker.toUpperCase(),
        quantity: parseFloat(quantity),
        avg_buy_price: parseFloat(buyPrice),
      })
      setTicker(''); setQuantity(''); setBuyPrice('')
      await fetchHoldings()
    } catch { setError('Failed to add. Check the ticker symbol.') }
    finally { setAdding(false) }
  }

  const deleteHolding = async (holdingId: number) => {
    setDeletingId(holdingId)
    try {
      await portfolioAPI.deleteHolding(portfolioId, holdingId)
      await fetchHoldings()
    } catch { setError('Failed to delete holding.') }
    finally { setDeletingId(null) }
  }

  const totalValue = holdings.reduce((s, h) => s + h.market_value, 0)
  const totalGL = holdings.reduce((s, h) => s + h.gain_loss, 0)
  const fmt = (n: number) => n.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})

  return (
    <div className="min-h-screen" style={{background:'#051424'}}>
      <div className="fixed inset-0 z-0 opacity-10 pointer-events-none dot-bg" />

      <header className="fixed top-0 w-full border-b border-[#1e293b] z-50 flex items-center justify-between px-8 h-16" style={{background:'#0f1117'}}>
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/dashboard')} className="flex items-center gap-1 text-xs uppercase tracking-wider hover:text-white transition-colors" style={{color:'#64748b'}}>
            <span className="material-symbols-outlined" style={{fontSize:'16px'}}>arrow_back</span> Portfolios
          </button>
          <div className="w-px h-4 bg-[#1e293b]" />
          <div className="flex items-center space-x-2">
            <span className="material-symbols-outlined" style={{color:'#4f46e5', fontSize:'18px'}}>candlestick_chart</span>
            <span className="text-sm font-bold text-white uppercase tracking-widest">QuantLens</span>
          </div>
        </div>
      </header>

      <main className="pt-24 pb-16 px-8 max-w-6xl mx-auto relative z-10">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-white">Portfolio Holdings</h1>
          <p className="text-sm mt-1" style={{color:'#64748b'}}>Live prices via Yahoo Finance</p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          {[
            {label:'Total Value', value:`$${fmt(totalValue)}`, icon:'payments'},
            {label:'Total Gain / Loss', value:`${totalGL>=0?'+':''}$${fmt(totalGL)}`, icon:'trending_up', color: totalGL>=0?'#10b981':'#ef4444'},
            {label:'Holdings', value:String(holdings.length), icon:'pie_chart'},
          ].map(c => (
            <div key={c.label} className="terminal-card p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-sm" style={{fontSize:'16px', color:'#4f46e5'}}>{c.icon}</span>
                <p className="label-caps" style={{marginBottom:0}}>{c.label}</p>
              </div>
              <p className="text-2xl font-semibold" style={{color: c.color || '#d4e4fa'}}>{c.value}</p>
            </div>
          ))}
        </div>

        {/* Risk X-Ray button */}
        <div className="flex justify-end mb-8">
          <button
            className="btn-primary"
            style={{width:'auto', padding:'8px 20px'}}
            onClick={() => navigate(`/portfolio/${portfolioId}/risk`)}
          >
            <span className="material-symbols-outlined" style={{fontSize:'14px', verticalAlign:'middle', marginRight:'6px'}}>analytics</span>
            View Risk X-Ray
          </button>
        </div>

        {/* Add holding */}
        <div className="terminal-card p-5 mb-8">
          <p className="label-caps mb-3">Add Holding</p>
          <div className="flex gap-3 flex-wrap items-end">
            {[
              {ph:'TCS.NS', label:'Ticker', val:ticker, set:setTicker, w:'120px'},
              {ph:'10', label:'Quantity', val:quantity, set:setQuantity, w:'100px', type:'number'},
              {ph:'150.00', label:'Avg Buy Price ($)', val:buyPrice, set:setBuyPrice, w:'140px', type:'number'},
            ].map(f => (
              <div key={f.label}>
                <label className="label-caps">{f.label}</label>
                <input className="input-terminal" style={{width:f.w, padding:'8px 12px'}}
                  placeholder={f.ph} type={f.type||'text'} value={f.val}
                  onChange={e => f.set(e.target.value)} />
              </div>
            ))}
            <button className="btn-primary" style={{width:'auto', padding:'8px 24px', marginBottom:'0'}}
              onClick={addHolding} disabled={adding}>
              {adding ? '...' : '+ Add'}
            </button>
          </div>
          {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
          <p className="text-xs mt-3" style={{color:'#334155'}}>
            Indian stocks: use <span className="font-mono" style={{color:'#475569'}}>TCS.NS</span>, <span className="font-mono" style={{color:'#475569'}}>INFY.NS</span>, <span className="font-mono" style={{color:'#475569'}}>RELIANCE.NS</span> · US stocks: <span className="font-mono" style={{color:'#475569'}}>AAPL</span>, <span className="font-mono" style={{color:'#475569'}}>MSFT</span>
          </p>
        </div>

        {/* Holdings table */}
        {loading ? (
          <div className="terminal-card p-12 text-center">
            <p className="text-xs uppercase tracking-wider" style={{color:'#475569'}}>Loading holdings...</p>
          </div>
        ) : holdings.length === 0 ? (
          <div className="terminal-card p-12 text-center">
            <span className="material-symbols-outlined text-4xl mb-3 block" style={{color:'#1e293b'}}>inbox</span>
            <p className="text-xs uppercase tracking-wider" style={{color:'#475569'}}>No holdings yet. Add your first position above.</p>
          </div>
        ) : (
          <div className="terminal-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  {['Ticker','Company','Sector','Qty','Avg Price','Current','Value','Gain/Loss',''].map(h => (
                    <th key={h} className="text-left px-4 py-3 label-caps" style={{marginBottom:0}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.id} className="border-b border-[#0d1c2d] hover:bg-[#0d1c2d] transition-colors">
                    <td className="px-4 py-3 font-bold text-white font-mono">{h.ticker}</td>
                    <td className="px-4 py-3 max-w-[140px] truncate" style={{color:'#94a3b8'}}>{h.company_name}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 font-mono uppercase" style={{
                        background: (SECTOR_COLORS[h.sector] || '#475569') + '20',
                        color: SECTOR_COLORS[h.sector] || '#475569',
                        border: `1px solid ${(SECTOR_COLORS[h.sector] || '#475569')}40`
                      }}>{h.sector}</span>
                    </td>
                    <td className="px-4 py-3 font-mono" style={{color:'#d4e4fa'}}>{h.quantity}</td>
                    <td className="px-4 py-3 font-mono" style={{color:'#94a3b8'}}>${h.avg_buy_price.toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono text-white">${h.current_price.toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono text-white">${h.market_value.toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono font-semibold" style={{color: h.gain_loss >= 0 ? '#10b981' : '#ef4444'}}>
                      {h.gain_loss >= 0 ? '+' : ''}${h.gain_loss.toFixed(2)} <span className="text-xs">({h.gain_loss_pct.toFixed(1)}%)</span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => deleteHolding(h.id)}
                        disabled={deletingId === h.id}
                        className="text-xs uppercase tracking-wider px-2 py-1 border border-[#1e293b] hover:border-red-500 hover:text-red-500 transition-colors"
                        style={{color: deletingId === h.id ? '#334155' : '#475569'}}
                      >
                        {deletingId === h.id ? '...' : 'Remove'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-3 border-t border-[#1e293b] flex items-center justify-between">
              <p className="text-xs uppercase tracking-wider" style={{color:'#475569'}}>
                {holdings.length} holding{holdings.length !== 1 ? 's' : ''} · Updated live
              </p>
              {/* Navigation buttons */}
<div className="flex gap-3 justify-end mb-8">
  <button
    className="btn-primary"
    style={{ width: 'auto', padding: '8px 20px', background: '#0f1117', border: '1px solid #1e293b', color: '#c3c0ff' }}
    onClick={() => navigate(`/portfolio/${portfolioId}/thesis`)}
  >
    <span className="material-symbols-outlined" style={{ fontSize: '14px', verticalAlign: 'middle', marginRight: '6px' }}>edit_note</span>
    Thesis Logger
  </button>
  <button
    className="btn-primary"
    style={{ width: 'auto', padding: '8px 20px', background: '#0f1117', border: '1px solid #1e293b', color: '#c3c0ff' }}
    onClick={() => navigate(`/portfolio/${portfolioId}/sentiment`)}
  >
    <span className="material-symbols-outlined" style={{ fontSize: '14px', verticalAlign: 'middle', marginRight: '6px' }}>psychology</span>
    Sentiment
  </button>
  <button
    className="btn-primary"
    style={{ width: 'auto', padding: '8px 20px' }}
    onClick={() => navigate(`/portfolio/${portfolioId}/risk`)}
  >
    <span className="material-symbols-outlined" style={{ fontSize: '14px', verticalAlign: 'middle', marginRight: '6px' }}>analytics</span>
    Risk X-Ray
  </button>
</div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}