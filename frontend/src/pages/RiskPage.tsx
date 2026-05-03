import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { riskAPI } from '../lib/api'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Cell } from 'recharts'

interface RiskMetrics {
  beta: number
  sharpe_ratio: number
  sortino_ratio: number
  annual_return_pct: number
  hist_var_95: number
  hist_var_99: number
  param_var_95: number
  param_var_99: number
  hist_var_95_dollar: number
  hist_var_99_dollar: number
}

interface StressResult {
  scenario_label: string
  scenario_description: string
  original_value: number
  stressed_value: number
  total_impact: number
  total_impact_pct: number
  holdings_impact: Array<{
    ticker: string
    sector: string
    shock_pct: number
    original_value: number
    stressed_value: number
    impact: number
  }>
}

interface RiskData {
  portfolio_id: number
  total_value: number
  holdings_count: number
  metrics: RiskMetrics
  correlation: { tickers: string[]; matrix: number[][] }
  stress_tests: Record<string, StressResult>
}

const SCENARIO_ICONS: Record<string, string> = {
  '2008_financial_crisis': 'crisis_alert',
  'covid_crash_2020': 'coronavirus',
  'rate_hike_100bps': 'trending_up',
  'it_sector_crash': 'computer',
  'crude_oil_spike': 'local_gas_station',
}

function MetricCard({ label, value, sub, color, icon }: {
  label: string; value: string; sub?: string; color?: string; icon: string
}) {
  return (
    <div className="terminal-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="material-symbols-outlined" style={{ fontSize: '16px', color: '#4f46e5' }}>{icon}</span>
        <p className="label-caps" style={{ marginBottom: 0 }}>{label}</p>
      </div>
      <p className="text-2xl font-semibold font-mono" style={{ color: color || '#d4e4fa' }}>{value}</p>
      {sub && <p className="text-xs mt-1 font-mono" style={{ color: '#475569' }}>{sub}</p>}
    </div>
  )
}

function CorrelationHeatmap({ tickers, matrix }: { tickers: string[]; matrix: number[][] }) {
  const getColor = (val: number) => {
    if (val >= 0.8) return '#ef4444'
    if (val >= 0.5) return '#f97316'
    if (val >= 0.2) return '#eab308'
    if (val >= -0.2) return '#475569'
    if (val >= -0.5) return '#3b82f6'
    return '#1d4ed8'
  }

  return (
    <div className="terminal-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="material-symbols-outlined" style={{ fontSize: '16px', color: '#4f46e5' }}>grid_on</span>
        <p className="label-caps" style={{ marginBottom: 0 }}>Correlation Matrix</p>
      </div>
      <p className="text-xs mb-4" style={{ color: '#475569' }}>
        Red = highly correlated (not diversified) · Blue = inverse correlation (well diversified)
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table className="text-xs font-mono">
          <thead>
            <tr>
              <th className="p-2" />
              {tickers.map(t => (
                <th key={t} className="p-2 text-center" style={{ color: '#94a3b8' }}>{t.replace('.NS', '')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={tickers[i]}>
                <td className="p-2 font-bold" style={{ color: '#94a3b8' }}>{tickers[i].replace('.NS', '')}</td>
                {row.map((val, j) => (
                  <td key={j} className="p-2 text-center" style={{
                    background: getColor(val) + '33',
                    color: getColor(val),
                    border: '1px solid #0d1c2d',
                    minWidth: '70px'
                  }}>
                    {val.toFixed(2)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-4 mt-4 flex-wrap">
        {[
          { color: '#ef4444', label: '> 0.8 High correlation' },
          { color: '#eab308', label: '0.2–0.5 Moderate' },
          { color: '#475569', label: '~0 Uncorrelated' },
          { color: '#3b82f6', label: 'Negative correlation' },
        ].map(l => (
          <div key={l.label} className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ background: l.color }} />
            <span className="text-xs" style={{ color: '#475569' }}>{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StressTestPanel({ stressTests }: { stressTests: Record<string, StressResult> }) {
  const [selected, setSelected] = useState(Object.keys(stressTests)[0])
  const result = stressTests[selected]

  const barData = result.holdings_impact.map(h => ({
    ticker: h.ticker.replace('.NS', ''),
    impact: h.impact,
    shock: h.shock_pct,
  }))

  return (
    <div className="terminal-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="material-symbols-outlined" style={{ fontSize: '16px', color: '#4f46e5' }}>bolt</span>
        <p className="label-caps" style={{ marginBottom: 0 }}>Stress Test — What-If Scenarios</p>
      </div>

      {/* Scenario selector */}
      <div className="flex gap-2 flex-wrap mb-6">
        {Object.entries(stressTests).map(([key, s]) => (
          <button key={key} onClick={() => setSelected(key)}
            className="text-xs px-3 py-1.5 uppercase tracking-wider border transition-all"
            style={{
              borderColor: selected === key ? '#4f46e5' : '#1e293b',
              color: selected === key ? '#c3c0ff' : '#475569',
              background: selected === key ? 'rgba(79,70,229,0.1)' : 'transparent',
            }}>
            <span className="material-symbols-outlined" style={{ fontSize: '12px', verticalAlign: 'middle', marginRight: '4px' }}>
              {SCENARIO_ICONS[key] || 'warning'}
            </span>
            {s.scenario_label}
          </button>
        ))}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="p-4" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
          <p className="label-caps mb-1">Current Value</p>
          <p className="text-lg font-mono font-semibold text-white">${result.original_value.toLocaleString()}</p>
        </div>
        <div className="p-4" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
          <p className="label-caps mb-1">Stressed Value</p>
          <p className="text-lg font-mono font-semibold" style={{ color: result.total_impact < 0 ? '#ef4444' : '#10b981' }}>
            ${result.stressed_value.toLocaleString()}
          </p>
        </div>
        <div className="p-4" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
          <p className="label-caps mb-1">Total Impact</p>
          <p className="text-lg font-mono font-semibold" style={{ color: result.total_impact < 0 ? '#ef4444' : '#10b981' }}>
            {result.total_impact < 0 ? '' : '+'}{result.total_impact.toLocaleString()} ({result.total_impact_pct}%)
          </p>
        </div>
      </div>

      {/* Bar chart */}
      <p className="label-caps mb-3">Impact by holding</p>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={barData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="ticker" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#475569', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Bar dataKey="impact" radius={0}>
            {barData.map((entry, i) => (
              <Cell key={i} fill={entry.impact < 0 ? '#ef4444' : '#10b981'} fillOpacity={0.8} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Holdings detail */}
      <table className="w-full text-xs font-mono mt-4">
        <thead>
          <tr className="border-b border-[#1e293b]">
            {['Ticker', 'Sector', 'Shock', 'Original', 'Stressed', 'Impact'].map(h => (
              <th key={h} className="text-left px-3 py-2 label-caps" style={{ marginBottom: 0 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.holdings_impact.map(h => (
            <tr key={h.ticker} className="border-b border-[#0d1c2d]">
              <td className="px-3 py-2 font-bold text-white">{h.ticker.replace('.NS', '')}</td>
              <td className="px-3 py-2" style={{ color: '#64748b' }}>{h.sector}</td>
              <td className="px-3 py-2" style={{ color: h.shock_pct < 0 ? '#ef4444' : '#10b981' }}>
                {h.shock_pct > 0 ? '+' : ''}{h.shock_pct}%
              </td>
              <td className="px-3 py-2" style={{ color: '#94a3b8' }}>${h.original_value.toLocaleString()}</td>
              <td className="px-3 py-2" style={{ color: '#94a3b8' }}>${h.stressed_value.toLocaleString()}</td>
              <td className="px-3 py-2 font-semibold" style={{ color: h.impact < 0 ? '#ef4444' : '#10b981' }}>
                {h.impact < 0 ? '' : '+'}{h.impact.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function RiskPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const portfolioId = Number(id)
  const [data, setData] = useState<RiskData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!localStorage.getItem('token')) { navigate('/login'); return }
    riskAPI.getMetrics(portfolioId)
      .then(res => setData(res.data))
      .catch(err => setError(err.response?.data?.detail || 'Failed to load risk metrics'))
      .finally(() => setLoading(false))
  }, [portfolioId])

  const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <div className="min-h-screen" style={{ background: '#051424' }}>
      <div className="fixed inset-0 z-0 opacity-10 pointer-events-none dot-bg" />

      <header className="fixed top-0 w-full border-b border-[#1e293b] z-50 flex items-center justify-between px-8 h-16" style={{ background: '#0f1117' }}>
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(`/portfolio/${portfolioId}`)}
            className="flex items-center gap-1 text-xs uppercase tracking-wider hover:text-white transition-colors" style={{ color: '#64748b' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>arrow_back</span> Holdings
          </button>
          <div className="w-px h-4 bg-[#1e293b]" />
          <div className="flex items-center space-x-2">
            <span className="material-symbols-outlined" style={{ color: '#4f46e5', fontSize: '18px' }}>candlestick_chart</span>
            <span className="text-sm font-bold text-white uppercase tracking-widest">QuantLens · Risk X-Ray</span>
          </div>
        </div>
      </header>

      <main className="pt-24 pb-16 px-8 max-w-6xl mx-auto relative z-10">
        {loading && (
          <div className="terminal-card p-16 text-center">
            <span className="material-symbols-outlined text-4xl mb-3 block" style={{ color: '#4f46e5' }}>donut_large</span>
            <p className="text-xs uppercase tracking-wider" style={{ color: '#475569' }}>
              Computing risk metrics — fetching 1 year of market data...
            </p>
          </div>
        )}

        {error && (
          <div className="terminal-card p-8 text-center">
            <p className="text-xs uppercase tracking-wider" style={{ color: '#ef4444' }}>{error}</p>
          </div>
        )}

        {data && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-semibold text-white">Risk X-Ray</h1>
              <p className="text-sm mt-1" style={{ color: '#64748b' }}>
                Portfolio value: <span className="font-mono text-white">${fmt(data.total_value)}</span> · {data.holdings_count} holdings analysed
              </p>
            </div>

            {/* Key metrics grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <MetricCard label="Beta" value={String(data.metrics.beta)}
                sub={data.metrics.beta > 1 ? 'More volatile than market' : 'Less volatile than market'}
                color={data.metrics.beta > 1.5 ? '#ef4444' : data.metrics.beta > 1 ? '#f97316' : '#10b981'}
                icon="show_chart" />
              <MetricCard label="Sharpe Ratio" value={String(data.metrics.sharpe_ratio)}
                sub={data.metrics.sharpe_ratio > 1 ? 'Good risk-adjusted return' : data.metrics.sharpe_ratio > 0 ? 'Positive but low' : 'Poor risk-adjusted return'}
                color={data.metrics.sharpe_ratio > 1 ? '#10b981' : data.metrics.sharpe_ratio > 0 ? '#eab308' : '#ef4444'}
                icon="balance" />
              <MetricCard label="Sortino Ratio" value={String(data.metrics.sortino_ratio)}
                sub="Downside risk adjusted"
                color={data.metrics.sortino_ratio > 1 ? '#10b981' : data.metrics.sortino_ratio > 0 ? '#eab308' : '#ef4444'}
                icon="trending_down" />
              <MetricCard label="Annual Return" value={`${data.metrics.annual_return_pct}%`}
                color={data.metrics.annual_return_pct > 0 ? '#10b981' : '#ef4444'}
                icon="percent" />
            </div>

            {/* VaR cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <MetricCard label="Hist VaR 95%" value={`${(data.metrics.hist_var_95 * 100).toFixed(2)}%`}
                sub={`$${Math.abs(data.metrics.hist_var_95_dollar).toLocaleString()} at risk`}
                color="#f97316" icon="warning" />
              <MetricCard label="Hist VaR 99%" value={`${(data.metrics.hist_var_99 * 100).toFixed(2)}%`}
                sub={`$${Math.abs(data.metrics.hist_var_99_dollar).toLocaleString()} at risk`}
                color="#ef4444" icon="error" />
              <MetricCard label="Param VaR 95%" value={`${(data.metrics.param_var_95 * 100).toFixed(2)}%`}
                sub="Assumes normal distribution" color="#f97316" icon="analytics" />
              <MetricCard label="Param VaR 99%" value={`${(data.metrics.param_var_99 * 100).toFixed(2)}%`}
                sub="Assumes normal distribution" color="#ef4444" icon="analytics" />
            </div>

            {/* VaR explanation */}
            <div className="terminal-card p-4 border-l-2 border-l-indigo-500">
              <p className="text-xs" style={{ color: '#64748b' }}>
                <span className="font-semibold text-white">How to read VaR:</span> Historical VaR 95% means on 95% of trading days,
                your daily loss will not exceed this amount. Parametric VaR assumes returns follow a normal distribution — Historical VaR makes no such assumption and is generally more accurate for real portfolios.
              </p>
            </div>

            {/* Correlation matrix */}
            <CorrelationHeatmap tickers={data.correlation.tickers} matrix={data.correlation.matrix} />

            {/* Stress tests */}
            <StressTestPanel stressTests={data.stress_tests} />
          </div>
        )}
      </main>
    </div>
  )
}