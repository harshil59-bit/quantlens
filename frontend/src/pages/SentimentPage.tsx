import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { portfolioAPI, sentimentAPI } from '../lib/api'

interface Article {
  title: string
  description: string
  url: string
  source: string
  published_at: string
  sentiment: string
  sentiment_score: number
  all_scores: { positive: number; negative: number; neutral: number }
}

interface SentimentData {
  ticker: string
  company_name: string
  sector: string
  signal: string
  signal_score: number
  positive_count: number
  negative_count: number
  neutral_count: number
  articles_analyzed: number
  articles: Article[]
}

interface Holding {
  id: number
  ticker: string
  company_name: string
  sector: string
}

const SIGNAL_COLORS: Record<string, string> = {
  'Bullish': '#10b981',
  'Mildly Bullish': '#34d399',
  'Neutral': '#64748b',
  'Mildly Bearish': '#f97316',
  'Bearish': '#ef4444',
}

export default function SentimentPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const portfolioId = Number(id)

  const [holdings, setHoldings] = useState<Holding[]>([])
  const [selectedHolding, setSelectedHolding] = useState<Holding | null>(null)
  const [sentimentData, setSentimentData] = useState<SentimentData | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingHoldings, setLoadingHoldings] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!localStorage.getItem('token')) { navigate('/login'); return }
    portfolioAPI.getHoldings(portfolioId)
      .then(res => {
        setHoldings(res.data)
        if (res.data.length > 0) setSelectedHolding(res.data[0])
      })
      .catch(() => navigate('/login'))
      .finally(() => setLoadingHoldings(false))
  }, [portfolioId])

  const analyzeSentiment = async () => {
    if (!selectedHolding) return
    setLoading(true)
    setError('')
    setSentimentData(null)
    try {
      const res = await sentimentAPI.getHoldingSentiment(portfolioId, selectedHolding.id)
      setSentimentData(res.data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch sentiment. Check your NewsAPI key.')
    } finally {
      setLoading(false)
    }
  }

  const signalColor = sentimentData ? (SIGNAL_COLORS[sentimentData.signal] || '#64748b') : '#64748b'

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
            <span className="text-sm font-bold text-white uppercase tracking-widest">QuantLens · Sentiment Analyzer</span>
          </div>
        </div>
      </header>

      <main className="pt-24 pb-16 px-8 max-w-5xl mx-auto relative z-10">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-white">News Sentiment Analyzer</h1>
          <p className="text-sm mt-1" style={{ color: '#64748b' }}>
            Powered by FinBERT — a BERT model fine-tuned on financial text
          </p>
        </div>

        {/* Holding selector */}
        <div className="terminal-card p-5 mb-6">
          <p className="label-caps mb-3">Select Holding to Analyze</p>
          {loadingHoldings ? (
            <p className="text-xs" style={{ color: '#475569' }}>Loading holdings...</p>
          ) : (
            <div className="flex gap-3 flex-wrap items-center">
              <div className="flex gap-2 flex-wrap">
                {holdings.map(h => (
                  <button key={h.id}
                    onClick={() => { setSelectedHolding(h); setSentimentData(null); setError('') }}
                    className="text-xs px-3 py-1.5 uppercase tracking-wider border transition-all font-mono"
                    style={{
                      borderColor: selectedHolding?.id === h.id ? '#4f46e5' : '#1e293b',
                      color: selectedHolding?.id === h.id ? '#c3c0ff' : '#475569',
                      background: selectedHolding?.id === h.id ? 'rgba(79,70,229,0.1)' : 'transparent',
                    }}>
                    {h.ticker.replace('.NS', '')}
                  </button>
                ))}
              </div>
              <button
                className="btn-primary"
                style={{ width: 'auto', padding: '8px 20px' }}
                onClick={analyzeSentiment}
                disabled={loading || !selectedHolding}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>hourglass_top</span>
                    Analyzing...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>psychology</span>
                    Run FinBERT
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        {loading && (
          <div className="terminal-card p-16 text-center">
            <span className="material-symbols-outlined text-4xl mb-3 block" style={{ color: '#4f46e5' }}>psychology</span>
            <p className="text-xs uppercase tracking-wider mb-2" style={{ color: '#475569' }}>
              Fetching news & running FinBERT analysis...
            </p>
            <p className="text-xs" style={{ color: '#334155' }}>
              This may take 20–30 seconds on first run while model loads
            </p>
          </div>
        )}

        {error && (
          <div className="terminal-card p-6 border-l-2" style={{ borderLeftColor: '#ef4444' }}>
            <p className="text-xs uppercase tracking-wider" style={{ color: '#ef4444' }}>{error}</p>
          </div>
        )}

        {sentimentData && (
          <div className="space-y-6">
            {/* Signal summary */}
            <div className="terminal-card p-6">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <p className="label-caps mb-1">Overall Signal</p>
                  <p className="text-4xl font-bold font-mono" style={{ color: signalColor }}>
                    {sentimentData.signal}
                  </p>
                  <p className="text-sm mt-1 font-mono" style={{ color: '#475569' }}>
                    Net score: {sentimentData.signal_score > 0 ? '+' : ''}{sentimentData.signal_score.toFixed(4)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-wider mb-2" style={{ color: '#475569' }}>
                    {sentimentData.articles_analyzed} articles analyzed
                  </p>
                  <p className="text-sm font-mono font-bold text-white">{sentimentData.company_name}</p>
                  <p className="text-xs font-mono" style={{ color: '#64748b' }}>{sentimentData.ticker} · {sentimentData.sector}</p>
                </div>
              </div>

              {/* Sentiment breakdown */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
                  <p className="label-caps mb-1">Bullish Articles</p>
                  <p className="text-2xl font-mono font-semibold" style={{ color: '#10b981' }}>
                    {sentimentData.positive_count}
                  </p>
                </div>
                <div className="p-4" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
                  <p className="label-caps mb-1">Neutral Articles</p>
                  <p className="text-2xl font-mono font-semibold" style={{ color: '#64748b' }}>
                    {sentimentData.neutral_count}
                  </p>
                </div>
                <div className="p-4" style={{ background: '#0d1c2d', border: '1px solid #1e293b' }}>
                  <p className="label-caps mb-1">Bearish Articles</p>
                  <p className="text-2xl font-mono font-semibold" style={{ color: '#ef4444' }}>
                    {sentimentData.negative_count}
                  </p>
                </div>
              </div>

              {/* Score bar */}
              <div className="mt-4">
                <div className="flex justify-between text-xs font-mono mb-1" style={{ color: '#475569' }}>
                  <span>Bearish -1.0</span>
                  <span>Neutral 0</span>
                  <span>Bullish +1.0</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: '#1e293b', position: 'relative' }}>
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: 0,
                    width: `${Math.abs(sentimentData.signal_score) * 50}%`,
                    height: '100%',
                    background: signalColor,
                    transform: sentimentData.signal_score >= 0 ? 'none' : 'translateX(-100%)',
                    borderRadius: '9999px',
                  }} />
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: '-2px',
                    width: '2px',
                    height: '12px',
                    background: '#475569',
                  }} />
                </div>
              </div>
            </div>

            {/* Articles list */}
            <div className="terminal-card p-5">
              <p className="label-caps mb-4">Article-Level Analysis</p>
              <div className="space-y-3">
                {sentimentData.articles.map((a, i) => (
                  <div key={i} className="p-4" style={{
                    background: '#0d1c2d',
                    border: '1px solid #1e293b',
                    borderLeft: `3px solid ${SIGNAL_COLORS[
                      a.sentiment === 'positive' ? 'Bullish' :
                      a.sentiment === 'negative' ? 'Bearish' : 'Neutral'
                    ] || '#64748b'}`
                  }}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <a href={a.url} target="_blank" rel="noopener noreferrer"
                          className="text-sm font-medium text-white hover:text-indigo-400 transition-colors">
                          {a.title}
                        </a>
                        {a.description && (
                          <p className="text-xs mt-1" style={{ color: '#64748b' }}>{a.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-xs font-mono" style={{ color: '#334155' }}>{a.source}</span>
                          <span className="text-xs font-mono" style={{ color: '#334155' }}>
                            {new Date(a.published_at).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-xs px-2 py-1 font-mono uppercase" style={{
                          background: (SIGNAL_COLORS[
                            a.sentiment === 'positive' ? 'Bullish' :
                            a.sentiment === 'negative' ? 'Bearish' : 'Neutral'
                          ] || '#64748b') + '20',
                          color: SIGNAL_COLORS[
                            a.sentiment === 'positive' ? 'Bullish' :
                            a.sentiment === 'negative' ? 'Bearish' : 'Neutral'
                          ] || '#64748b',
                          border: `1px solid ${(SIGNAL_COLORS[
                            a.sentiment === 'positive' ? 'Bullish' :
                            a.sentiment === 'negative' ? 'Bearish' : 'Neutral'
                          ] || '#64748b')}40`
                        }}>
                          {a.sentiment === 'positive' ? 'Bullish' :
                           a.sentiment === 'negative' ? 'Bearish' : 'Neutral'}
                        </span>
                        <p className="text-xs font-mono mt-1" style={{ color: '#475569' }}>
                          {(a.sentiment_score * 100).toFixed(0)}% confidence
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Model explanation */}
            <div className="terminal-card p-4 border-l-2 border-l-indigo-500">
              <p className="text-xs" style={{ color: '#64748b' }}>
                <span className="font-semibold text-white">About FinBERT:</span> This analysis uses ProsusAI/FinBERT,
                a BERT model pre-trained on financial communications (earnings calls, analyst reports, financial news).
                Unlike generic sentiment models, FinBERT understands domain-specific language — phrases like
                "revenue miss" or "guidance cut" are correctly interpreted as negative signals.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}