import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { portfolioAPI, thesisAPI } from '../lib/api'

interface Holding {
  id: number
  ticker: string
  company_name: string
  current_price: number
  avg_buy_price: number
}

interface Thesis {
  holding_id: number
  ticker: string
  company_name: string
  reason: string
  target_price: number
  stop_loss: number
  horizon_days: number
  sentiment_tag: string
  outcome: string
  created_at: string
}

const OUTCOME_LABELS: Record<string, { label: string; color: string }> = {
  'still_open': { label: 'Open', color: '#4f46e5' },
  'played_out': { label: 'Played Out ✓', color: '#10b981' },
  'stopped_out': { label: 'Stopped Out', color: '#ef4444' },
  'thesis_broken': { label: 'Thesis Broken', color: '#f97316' },
}

const SENTIMENT_COLORS: Record<string, string> = {
  'Bullish': '#10b981',
  'Neutral': '#64748b',
  'Bearish': '#ef4444',
}

export default function ThesisPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const portfolioId = Number(id)

  const [holdings, setHoldings] = useState<Holding[]>([])
  const [theses, setTheses] = useState<Thesis[]>([])
  const [selectedHolding, setSelectedHolding] = useState<Holding | null>(null)
  const [form, setForm] = useState({
    reason: '',
    target_price: '',
    stop_loss: '',
    horizon_days: '',
    sentiment_tag: 'Bullish',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const fetchData = async () => {
    const [holdingsRes, thesesRes] = await Promise.all([
      portfolioAPI.getHoldings(portfolioId),
      thesisAPI.getAllForPortfolio(portfolioId),
    ])
    setHoldings(holdingsRes.data)
    setTheses(thesesRes.data)
    if (holdingsRes.data.length > 0 && !selectedHolding) {
      setSelectedHolding(holdingsRes.data[0])
    }
  }

  useEffect(() => {
    if (!localStorage.getItem('token')) { navigate('/login'); return }
    fetchData()
  }, [portfolioId])

  useEffect(() => {
    if (!selectedHolding) return
    const existing = theses.find(t => t.holding_id === selectedHolding.id)
    if (existing) {
      setForm({
        reason: existing.reason || '',
        target_price: existing.target_price?.toString() || '',
        stop_loss: existing.stop_loss?.toString() || '',
        horizon_days: existing.horizon_days?.toString() || '',
        sentiment_tag: existing.sentiment_tag || 'Bullish',
      })
    } else {
      setForm({ reason: '', target_price: '', stop_loss: '', horizon_days: '', sentiment_tag: 'Bullish' })
    }
    setSaved(false)
  }, [selectedHolding])

  const saveThesis = async () => {
    if (!selectedHolding) return
    setSaving(true)
    try {
      await thesisAPI.create(selectedHolding.id, {
        reason: form.reason,
        target_price: form.target_price ? parseFloat(form.target_price) : undefined,
        stop_loss: form.stop_loss ? parseFloat(form.stop_loss) : undefined,
        horizon_days: form.horizon_days ? parseInt(form.horizon_days) : undefined,
        sentiment_tag: form.sentiment_tag,
      })
      await fetchData()
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  const updateOutcome = async (holdingId: number, outcome: string) => {
    await thesisAPI.updateOutcome(holdingId, outcome)
    await fetchData()
  }

  const currentThesis = selectedHolding ? theses.find(t => t.holding_id === selectedHolding.id) : null

  return (
    <div className="min-h-screen" style={{ background: '#051424' }}>
      <div className="fixed inset-0 z-0 opacity-10 pointer-events-none dot-bg" />

      <header className="fixed top-0 w-full border-b border-[#1e293b] z-50 flex items-center justify-between px-8 h-16" style={{ background: '#0f1117' }}>
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(`/portfolio/${portfolioId}`)}
            className="flex items-center gap-1 text-xs uppercase tracking-wider hover:text-white transition-colors"
            style={{ color: '#64748b' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>arrow_back</span> Holdings
          </button>
          <div className="w-px h-4 bg-[#1e293b]" />
          <div className="flex items-center space-x-2">
            <span className="material-symbols-outlined" style={{ color: '#4f46e5', fontSize: '18px' }}>candlestick_chart</span>
            <span className="text-sm font-bold text-white uppercase tracking-widest">QuantLens · Thesis Logger</span>
          </div>
        </div>
      </header>

      <main className="pt-24 pb-16 px-8 max-w-5xl mx-auto relative z-10">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-white">Investment Thesis Logger</h1>
          <p className="text-sm mt-1" style={{ color: '#64748b' }}>
            Document your investment reasoning and track outcomes over time
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Left — holding selector */}
          <div className="col-span-1 space-y-2">
            <p className="label-caps mb-3">Holdings</p>
            {holdings.map(h => {
              const thesis = theses.find(t => t.holding_id === h.id)
              const outcome = thesis?.outcome
              return (
                <button key={h.id}
                  onClick={() => setSelectedHolding(h)}
                  className="w-full text-left p-3 border transition-all"
                  style={{
                    borderColor: selectedHolding?.id === h.id ? '#4f46e5' : '#1e293b',
                    background: selectedHolding?.id === h.id ? 'rgba(79,70,229,0.05)' : '#0f1117',
                  }}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-mono font-bold text-white">{h.ticker.replace('.NS', '')}</span>
                    {outcome && (
                      <span className="text-xs px-1.5 py-0.5" style={{
                        background: (OUTCOME_LABELS[outcome]?.color || '#475569') + '20',
                        color: OUTCOME_LABELS[outcome]?.color || '#475569',
                      }}>
                        {OUTCOME_LABELS[outcome]?.label}
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5 truncate" style={{ color: '#475569' }}>{h.company_name}</p>
                  {thesis?.reason && (
                    <p className="text-xs mt-1 truncate italic" style={{ color: '#334155' }}>{thesis.reason}</p>
                  )}
                </button>
              )
            })}
          </div>

          {/* Right — thesis form */}
          <div className="col-span-2">
            {selectedHolding && (
              <div className="terminal-card p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold font-mono text-white">{selectedHolding.ticker}</h2>
                    <p className="text-xs" style={{ color: '#64748b' }}>{selectedHolding.company_name}</p>
                  </div>
                  {currentThesis && (
                    <div>
                      <p className="label-caps mb-1">Outcome</p>
                      <select
                        className="input-terminal text-xs"
                        style={{ padding: '4px 8px', width: 'auto' }}
                        value={currentThesis.outcome}
                        onChange={e => updateOutcome(selectedHolding.id, e.target.value)}
                      >
                        {Object.entries(OUTCOME_LABELS).map(([val, { label }]) => (
                          <option key={val} value={val}>{label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Why are you buying */}
                <div>
                  <label className="label-caps">Investment Thesis</label>
                  <textarea
                    className="input-terminal w-full"
                    style={{ padding: '10px 12px', minHeight: '80px', resize: 'vertical' }}
                    placeholder="Why are you buying this? What's your edge? What needs to happen for this to work?"
                    value={form.reason}
                    onChange={e => setForm({ ...form, reason: e.target.value })}
                  />
                </div>

                {/* Sentiment tag */}
                <div>
                  <label className="label-caps">Sentiment</label>
                  <div className="flex gap-2">
                    {['Bullish', 'Neutral', 'Bearish'].map(tag => (
                      <button key={tag}
                        onClick={() => setForm({ ...form, sentiment_tag: tag })}
                        className="text-xs px-3 py-1.5 uppercase tracking-wider border transition-all"
                        style={{
                          borderColor: form.sentiment_tag === tag ? SENTIMENT_COLORS[tag] : '#1e293b',
                          color: form.sentiment_tag === tag ? SENTIMENT_COLORS[tag] : '#475569',
                          background: form.sentiment_tag === tag ? SENTIMENT_COLORS[tag] + '15' : 'transparent',
                        }}>
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Targets */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="label-caps">Target Price</label>
                    <input className="input-terminal" style={{ padding: '8px 12px' }}
                      placeholder="e.g. 3500" type="number"
                      value={form.target_price}
                      onChange={e => setForm({ ...form, target_price: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-caps">Stop Loss</label>
                    <input className="input-terminal" style={{ padding: '8px 12px' }}
                      placeholder="e.g. 2000" type="number"
                      value={form.stop_loss}
                      onChange={e => setForm({ ...form, stop_loss: e.target.value })} />
                  </div>
                  <div>
                    <label className="label-caps">Horizon (days)</label>
                    <input className="input-terminal" style={{ padding: '8px 12px' }}
                      placeholder="e.g. 90" type="number"
                      value={form.horizon_days}
                      onChange={e => setForm({ ...form, horizon_days: e.target.value })} />
                  </div>
                </div>

                {/* Risk/reward ratio */}
                {selectedHolding && form.target_price && form.stop_loss && (
                  <div className="p-3" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
                    <p className="label-caps mb-1">Risk / Reward</p>
                    <p className="font-mono text-sm text-white">
                      {(() => {
                        const current = selectedHolding.avg_buy_price
                        const target = parseFloat(form.target_price)
                        const stop = parseFloat(form.stop_loss)
                        const reward = target - current
                        const risk = current - stop
                        if (risk <= 0) return 'Invalid stop loss'
                        const ratio = (reward / risk).toFixed(2)
                        return `${ratio}:1 — ${parseFloat(ratio) >= 2 ? '✓ Good' : '⚠ Low'}`
                      })()}
                    </p>
                  </div>
                )}

                <button className="btn-primary" onClick={saveThesis} disabled={saving}>
                  {saving ? 'Saving...' : saved ? '✓ Thesis Saved' : 'Save Thesis'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Decision journal */}
        {theses.length > 0 && (
          <div className="terminal-card p-5 mt-8">
            <p className="label-caps mb-4">Decision Journal — All Theses</p>
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  {['Ticker', 'Sentiment', 'Target', 'Stop', 'Horizon', 'Outcome', 'Date'].map(h => (
                    <th key={h} className="text-left px-3 py-2 label-caps" style={{ marginBottom: 0 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {theses.map(t => (
                  <tr key={t.holding_id} className="border-b border-[#0d1c2d] hover:bg-[#0d1c2d] transition-colors">
                    <td className="px-3 py-2 font-bold text-white">{t.ticker?.replace('.NS', '')}</td>
                    <td className="px-3 py-2" style={{ color: SENTIMENT_COLORS[t.sentiment_tag] || '#64748b' }}>
                      {t.sentiment_tag}
                    </td>
                    <td className="px-3 py-2" style={{ color: '#94a3b8' }}>
                      {t.target_price ? `$${t.target_price}` : '—'}
                    </td>
                    <td className="px-3 py-2" style={{ color: '#94a3b8' }}>
                      {t.stop_loss ? `$${t.stop_loss}` : '—'}
                    </td>
                    <td className="px-3 py-2" style={{ color: '#94a3b8' }}>
                      {t.horizon_days ? `${t.horizon_days}d` : '—'}
                    </td>
                    <td className="px-3 py-2">
                      <span style={{ color: OUTCOME_LABELS[t.outcome]?.color || '#475569' }}>
                        {OUTCOME_LABELS[t.outcome]?.label || t.outcome}
                      </span>
                    </td>
                    <td className="px-3 py-2" style={{ color: '#334155' }}>
                      {t.created_at ? new Date(t.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}