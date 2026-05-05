import React, { useEffect, useMemo, useState } from 'react'

const fallbackCandles = [
  { ts: '09:30', open: 168.9, high: 169.7, low: 168.6, close: 169.4, volume: 4300 },
  { ts: '09:35', open: 169.4, high: 170.1, low: 169.2, close: 169.9, volume: 4800 },
  { ts: '09:40', open: 169.9, high: 170.5, low: 169.7, close: 170.2, volume: 5100 },
  { ts: '09:45', open: 170.2, high: 170.9, low: 170.0, close: 170.6, volume: 5900 },
  { ts: '09:50', open: 170.6, high: 171.0, low: 170.4, close: 170.8, volume: 6200 },
  { ts: '09:55', open: 170.8, high: 171.4, low: 170.7, close: 171.1, volume: 7000 },
  { ts: '10:00', open: 171.1, high: 171.5, low: 170.9, close: 171.3, volume: 7600 }
]

const fallbackChain = [
  { expiry: '2026-05-08', strike: 168, type: 'call', bid: 3.1, ask: 3.3, mid: 3.2, implied_volatility: 0.36, open_interest: 812, delta: 0.71 },
  { expiry: '2026-05-08', strike: 170, type: 'call', bid: 1.95, ask: 2.08, mid: 2.02, implied_volatility: 0.34, open_interest: 1132, delta: 0.56 },
  { expiry: '2026-05-08', strike: 172, type: 'call', bid: 1.12, ask: 1.21, mid: 1.16, implied_volatility: 0.35, open_interest: 1045, delta: 0.41 },
  { expiry: '2026-05-08', strike: 168, type: 'put', bid: 0.65, ask: 0.72, mid: 0.69, implied_volatility: 0.37, open_interest: 655, delta: -0.27 },
  { expiry: '2026-05-08', strike: 170, type: 'put', bid: 1.11, ask: 1.19, mid: 1.15, implied_volatility: 0.35, open_interest: 1250, delta: -0.44 },
  { expiry: '2026-05-08', strike: 172, type: 'put', bid: 2.05, ask: 2.19, mid: 2.12, implied_volatility: 0.36, open_interest: 901, delta: -0.62 },
  { expiry: '2026-05-15', strike: 168, type: 'call', bid: 3.8, ask: 4.0, mid: 3.9, implied_volatility: 0.38, open_interest: 1200, delta: 0.66 },
  { expiry: '2026-05-15', strike: 170, type: 'call', bid: 2.75, ask: 2.89, mid: 2.82, implied_volatility: 0.37, open_interest: 1400, delta: 0.53 },
  { expiry: '2026-05-15', strike: 172, type: 'call', bid: 1.82, ask: 1.95, mid: 1.88, implied_volatility: 0.37, open_interest: 1110, delta: 0.43 }
]

const fallbackAnalysis = {
  recommendation: 'LONG_CALL',
  confidence: 72,
  strike: 170,
  expiry: '2026-05-15',
  option_price_entry: { limit: 1.95, acceptable_max: 2.08 },
  underlying_entry: { limit: 170.15, acceptable_slippage_pct: 0.35 },
  position_size_pct_of_capital: 1,
  stop_loss: { type: 'underlying_price', value: 168.7 },
  take_profit: { type: 'underlying_price', value: 173.4 },
  time_horizon_minutes: 180,
  rationale: {
    technical: ['price above VWAP', 'MACD histogram positive', 'RSI rising', 'volume expanding'],
    fundamental: ['sector strength positive', 'no major bearish catalyst']
  },
  option_metrics: { mid: 2.02, bid: 1.95, ask: 2.08, iv: 0.34, oi: 1132, delta: 0.56, iv_rank: 45 },
  notes: 'Example dashboard data. Replace with live /analyze and /provider-data responses.'
}

const fallbackMorningScan = {
  session: 'pre-market',
  top_pick: { symbol: 'AAPL', direction: 'CALL', score: 84, confidence: 72, recommendation: 'LONG_CALL', entry: 1.95, expiry: '2026-05-15', strike: 170, reason: ['price above VWAP', 'sector strength positive', 'no major bearish catalyst'] },
  bullish: [
    { symbol: 'AAPL', direction: 'CALL', score: 84, confidence: 72, recommendation: 'LONG_CALL', entry: 1.95, expiry: '2026-05-15', strike: 170, reason: ['price above VWAP', 'sector strength positive', 'no major bearish catalyst'] },
    { symbol: 'NVDA', direction: 'CALL', score: 79, confidence: 69, recommendation: 'LONG_CALL', entry: 4.1, expiry: '2026-05-15', strike: 900, reason: ['momentum breakout', 'volume expanding', 'positive news flow'] }
  ],
  bearish: [
    { symbol: 'TSLA', direction: 'PUT', score: 67, confidence: 61, recommendation: 'LONG_PUT', entry: 2.15, expiry: '2026-05-08', strike: 170, reason: ['below VWAP', 'failed breakout', 'weak pre-market tape'] }
  ],
  skip: [
    { symbol: 'SPY', direction: 'SKIP', score: 40, confidence: 40, recommendation: 'NO_TRADE', entry: null, expiry: null, strike: null, reason: ['choppy overnight action', 'no clear edge'] }
  ],
  summary: { bullish_count: 2, bearish_count: 1, skip_count: 1 }
}

const baseUrl = import.meta.env.VITE_API_URL || ''
const quickSymbols = ['AAPL', 'TSLA', 'SPY', 'NVDA']
const dataProviders = [
  { value: 'live', label: 'Live feed' },
  { value: 'mock', label: 'Mock demo' }
]

function groupByExpiry(chain) {
  return chain.reduce((acc, option) => {
    acc[option.expiry] = acc[option.expiry] || []
    acc[option.expiry].push(option)
    return acc
  }, {})
}

function formatMoney(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-'
  return `$${Number(value).toFixed(2)}`
}

function formatPct(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-'
  return `${Number(value).toFixed(1)}%`
}

function formatSignedPct(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-'
  return `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(2)}%`
}

function computeLinePath(values, width, height, padding) {
  const numbers = values.map((item) => Number(item))
  const min = Math.min(...numbers)
  const max = Math.max(...numbers)
  const range = max - min || 1
  const innerWidth = width - padding * 2
  const innerHeight = height - padding * 2
  return numbers
    .map((value, index) => {
      const x = padding + (index / Math.max(numbers.length - 1, 1)) * innerWidth
      const y = padding + (1 - (value - min) / range) * innerHeight
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
    })
    .join(' ')
}

function StatCard({ label, value, detail, tone = 'neutral' }) {
  return (
    <div className={`stat-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  )
}

function SectionTitle({ eyebrow, title, action }) {
  return (
    <div className="section-title">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      {action ? <div className="section-action">{action}</div> : null}
    </div>
  )
}

function MorningScanPanel({ scan, onSelectSymbol }) {
  const topPick = scan?.top_pick

  return (
    <div className="panel scan-panel">
      <SectionTitle
        eyebrow="AI Morning Picks"
        title="What to trade before the open"
        action={<span className="chip soft">{scan?.session || 'pre-market'}</span>}
      />

      <div className="scan-hero">
        <div>
          <p className="meta-label">Best idea right now</p>
          <h3>{topPick ? `${topPick.symbol} · ${topPick.direction}` : 'No clear setup'}</h3>
          <p className="subtle">The app ranks tickers into call, put, or skip ideas based on momentum, VWAP, volume, and event flow before the open.</p>
        </div>
        {topPick ? <div className={`status-pill big ${topPick.direction === 'CALL' ? 'bull' : topPick.direction === 'PUT' ? 'bear' : 'neutral'}`}>Score {topPick.score}</div> : null}
      </div>

      <div className="scan-columns">
        <div>
          <h4>Best calls</h4>
          <div className="scan-list">
            {(scan?.bullish || []).map((item) => (
              <button key={`call-${item.symbol}`} className="scan-row" onClick={() => onSelectSymbol(item.symbol)}>
                <div>
                  <strong>{item.symbol}</strong>
                  <span>{item.expiry} · {item.strike}C</span>
                </div>
                <div className="scan-row-right">
                  <span className="scan-badge bull">CALL</span>
                  <strong>{item.score}</strong>
                </div>
              </button>
            ))}
          </div>
        </div>
        <div>
          <h4>Best puts</h4>
          <div className="scan-list">
            {(scan?.bearish || []).map((item) => (
              <button key={`put-${item.symbol}`} className="scan-row" onClick={() => onSelectSymbol(item.symbol)}>
                <div>
                  <strong>{item.symbol}</strong>
                  <span>{item.expiry} · {item.strike}P</span>
                </div>
                <div className="scan-row-right">
                  <span className="scan-badge bear">PUT</span>
                  <strong>{item.score}</strong>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="scan-footer">
        <div><span>Bullish</span><strong>{scan?.summary?.bullish_count ?? 0}</strong></div>
        <div><span>Bearish</span><strong>{scan?.summary?.bearish_count ?? 0}</strong></div>
        <div><span>Skip</span><strong>{scan?.summary?.skip_count ?? 0}</strong></div>
      </div>
    </div>
  )
}

function AIHeroStrip({ scan, onSelectSymbol }) {
  const topPick = scan?.top_pick
  const callText = topPick?.direction === 'CALL' ? 'BUY CALL' : 'WATCH CALL'
  const putText = topPick?.direction === 'PUT' ? 'BUY PUT' : 'WATCH PUT'

  return (
    <div className="panel ai-strip-panel">
      <SectionTitle eyebrow="AI scanner" title="Morning trade call" action={<span className="chip soft">Automatic pre-open scan</span>} />
      <div className="ai-strip-grid">
        <div className={`ai-strip-main ${topPick?.direction === 'CALL' ? 'bull' : topPick?.direction === 'PUT' ? 'bear' : 'neutral'}`}>
          <span className="meta-label">Top signal</span>
          <h2>{topPick ? `${topPick.symbol} · ${topPick.direction}` : 'NO CLEAR TRADE'}</h2>
          <p>
            {topPick
              ? `The AI is suggesting ${topPick.direction === 'CALL' ? 'a call' : 'a put'} setup on ${topPick.symbol} with score ${topPick.score}.`
              : 'The scan does not see a strong edge right now.'}
          </p>
        </div>
        <div className="ai-strip-actions">
          <button className={`ai-action ${topPick?.direction === 'CALL' ? 'bull' : ''}`} onClick={() => topPick && onSelectSymbol(topPick.symbol)}>{callText}</button>
          <button className={`ai-action ${topPick?.direction === 'PUT' ? 'bear' : ''}`} onClick={() => topPick && onSelectSymbol(topPick.symbol)}>{putText}</button>
          <div className="ai-action neutral">{topPick ? `SKIP if score < ${topPick.score}` : 'SKIP if no edge'}</div>
        </div>
      </div>
    </div>
  )
}

function MorningPlanPanel({ scan, analysis }) {
  const topPick = scan?.top_pick
  const steps = [
    topPick?.direction === 'CALL' ? `Watch ${topPick.symbol} for a call entry near ${formatMoney(topPick.entry)}` : null,
    topPick?.direction === 'PUT' ? `Watch ${topPick.symbol} for a put entry near ${formatMoney(topPick.entry)}` : null,
    `Only trade if the morning scan and ticker view agree`,
    `Skip the day if the app shows NO_TRADE or score is weak`
  ].filter(Boolean)

  return (
    <div className="panel morning-plan-panel">
      <SectionTitle eyebrow="Morning plan" title="How to use this scan" action={<span className="chip soft">Pre-open rules</span>} />
      <div className="plan-highlight">
        <div>
          <span className="meta-label">Top pick</span>
          <strong>{topPick ? `${topPick.symbol} · ${topPick.direction}` : 'No top pick'}</strong>
        </div>
        <div>
          <span className="meta-label">Bias</span>
          <strong>{analysis.recommendation.replace('_', ' ')}</strong>
        </div>
      </div>
      <ul className="plan-list">
        {steps.map((step) => <li key={step}>{step}</li>)}
      </ul>
    </div>
  )
}

function buildAiReply(message, context) {
  const text = (message || '').toLowerCase().trim()
  const topPick = context?.scan?.top_pick
  const recommendation = context?.analysis?.recommendation || 'NO_TRADE'
  const symbol = context?.symbol || topPick?.symbol || 'the market'

  if (!text) {
    return 'Ask me what to trade, whether a ticker looks bullish or bearish, or if the setup is a call, put, or skip.'
  }

  if (/(what|which).*(trade|buy)|what should i trade|best trade|what to trade/.test(text)) {
    if (topPick) {
      const side = topPick.direction === 'CALL' ? 'BUY CALL' : topPick.direction === 'PUT' ? 'BUY PUT' : 'SKIP'
      return `${side} on ${topPick.symbol}. Score ${topPick.score}. Entry around ${formatMoney(topPick.entry)}. The app sees ${topPick.reason?.[0] || 'a bullish/bearish edge'} as the main driver.`
    }
    return 'I do not see a strong edge right now, so the current answer is SKIP.'
  }

  if (/bull|up|call|long/.test(text)) {
    return `${symbol} looks ${recommendation === 'LONG_CALL' ? 'bullish' : recommendation === 'LONG_PUT' ? 'bearish' : 'mixed'}. Current view: ${recommendation.replace('_', ' ')}. Use the trade ticket for the exact strike and limit.`
  }

  if (/bear|down|put|short/.test(text)) {
    return `${symbol} is currently ${recommendation === 'LONG_PUT' ? 'bearish' : recommendation === 'LONG_CALL' ? 'bullish' : 'unclear'}. If the scan confirms weakness, the app will favor a put setup.`
  }

  if (/open|morning|pre-market/.test(text)) {
    return `Before the open, the best scan is ${topPick ? `${topPick.symbol} ${topPick.direction}` : 'not strong enough yet'}. Watch the morning scan and only trade if the score stays high.`
  }

  if (/stop|risk/.test(text)) {
    return `For ${symbol}, the app is using a stop near ${formatMoney(context?.analysis?.stop_loss?.value)} and a target near ${formatMoney(context?.analysis?.take_profit?.value)}.`
  }

  return `I can help with calls, puts, pre-market picks, stops, targets, and whether a setup is worth trading. For ${symbol}, the current app view is ${recommendation.replace('_', ' ')}.`
}

function AIAssistant({ context, open, onToggleOpen }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'I can scan the market, explain bullish or bearish setups, and help you decide call, put, or skip.' }
  ])
  const [input, setInput] = useState('')

  function sendMessage() {
    const text = input.trim()
    if (!text) return
    const userMessage = { role: 'user', text }
    const assistantMessage = { role: 'assistant', text: buildAiReply(text, context) }
    setMessages((current) => [...current, userMessage, assistantMessage])
    setInput('')
    onToggleOpen(true)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className={`ai-assistant ${open ? 'open' : ''}`}>
      <button className="ai-fab" onClick={() => onToggleOpen(!open)} aria-label="Open AI assistant">
        <span className="ai-fab-emoji">🤖</span>
        <span className="ai-fab-label">AI</span>
      </button>

      <div className="ai-tooltip">Ask me what to trade</div>

      <div className="ai-drawer panel">
        <div className="ai-drawer-header">
          <div>
            <p className="eyebrow">AI Assistant</p>
            <h3>Ask anything about trade</h3>
          </div>
          <button className="ai-close" onClick={() => onToggleOpen(false)}>✕</button>
        </div>
        <div className="ai-chat-log">
          {messages.map((message, index) => (
            <div key={`${message.role}-${index}`} className={`ai-msg ${message.role}`}>
              {message.text}
            </div>
          ))}
        </div>
        <div className="ai-input-row">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask: what should I trade? call or put on AAPL?"
            rows={3}
          />
          <button className="ai-send" onClick={sendMessage}>Ask AI</button>
        </div>
      </div>
    </div>
  )
}

function MiniChart({ candles, analysis }) {
  const width = 760
  const height = 250
  const prices = candles.map((c) => c.close)
  const volumes = candles.map((c) => c.volume)
  const pricePath = computeLinePath(prices, width, height, 18)
  const volumePath = computeLinePath(volumes, width, 96, 18)

  return (
    <div className="panel chart-panel">
      <SectionTitle
        eyebrow="Intraday map"
        title="Price action and volume"
        action={<span className="chip soft">VWAP • EMA9 • EMA20</span>}
      />
      <div className="chart-meta">
        <div>
          <span className="meta-label">Current bias</span>
          <strong className={analysis.recommendation === 'LONG_CALL' ? 'bull-text' : analysis.recommendation === 'LONG_PUT' ? 'bear-text' : ''}>
            {analysis.recommendation.replace('_', ' ')}
          </strong>
        </div>
        <div>
          <span className="meta-label">Trade horizon</span>
          <strong>{analysis.time_horizon_minutes} min</strong>
        </div>
        <div>
          <span className="meta-label">Entry limit</span>
          <strong>{formatMoney(analysis.option_price_entry?.limit)}</strong>
        </div>
      </div>
      <div className="chart-frame">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Price chart">
          <defs>
            <linearGradient id="priceFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="rgba(111, 180, 255, 0.32)" />
              <stop offset="100%" stopColor="rgba(111, 180, 255, 0.03)" />
            </linearGradient>
            <linearGradient id="glowLine" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="#8ad1ff" />
              <stop offset="100%" stopColor="#85f2c5" />
            </linearGradient>
          </defs>
          <path d={`${pricePath} L ${width - 18} ${height - 18} L 18 ${height - 18} Z`} fill="url(#priceFill)" />
          <path d={pricePath} className="chart-line" />
        </svg>
        <svg viewBox="0 0 760 96" className="volume-svg" role="img" aria-label="Volume chart">
          <path d={volumePath} className="volume-line" />
        </svg>
      </div>
      <div className="axis-row">
        {candles.map((c) => (
          <span key={c.ts}>{c.ts}</span>
        ))}
      </div>
    </div>
  )
}

function OptionsTable({ chain, expiry, selectedType, onSelectType, onSelectExpiry, onSelectRow }) {
  const byExpiry = groupByExpiry(chain)
  const expiries = Object.keys(byExpiry)
  const rows = byExpiry[expiry] || []
  const filtered = rows.filter((row) => row.type === selectedType)

  return (
    <div className="panel options-panel">
      <SectionTitle
        eyebrow="Options chain"
        title="Liquid strikes"
        action={
          <div className="toggle-row">
            <button className={selectedType === 'call' ? 'toggle active' : 'toggle'} onClick={() => onSelectType('call')}>Calls</button>
            <button className={selectedType === 'put' ? 'toggle active' : 'toggle'} onClick={() => onSelectType('put')}>Puts</button>
          </div>
        }
      />

      <div className="expiry-row">
        {expiries.map((item) => (
          <button key={item} className={item === expiry ? 'expiry-chip active' : 'expiry-chip'} onClick={() => onSelectExpiry(item)}>
            {item}
          </button>
        ))}
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Strike</th>
              <th>Bid</th>
              <th>Ask</th>
              <th>Mid</th>
              <th>IV</th>
              <th>OI</th>
              <th>Delta</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={`${row.expiry}-${row.strike}-${row.type}`} onClick={() => onSelectRow(row)}>
                <td>{row.strike}</td>
                <td>{formatMoney(row.bid)}</td>
                <td>{formatMoney(row.ask)}</td>
                <td>{formatMoney(row.mid)}</td>
                <td>{formatPct(row.implied_volatility * 100)}</td>
                <td>{row.open_interest}</td>
                <td className={row.delta >= 0 ? 'bull-text' : 'bear-text'}>{row.delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function TradeTicket({ analysis, selectedOption, providerStatus, currentPrice, prevClose }) {
  return (
    <div className="panel ticket-panel">
      <SectionTitle
        eyebrow="Trade ticket"
        title="Directional setup"
        action={<span className={`status-pill ${analysis.recommendation === 'LONG_CALL' ? 'bull' : analysis.recommendation === 'LONG_PUT' ? 'bear' : 'neutral'}`}>{analysis.recommendation.replace('_', ' ')}</span>}
      />

      <div className="ticket-topline">
        <div>
          <span className="meta-label">Provider</span>
          <strong>{providerStatus}</strong>
        </div>
        <div>
          <span className="meta-label">Spot</span>
          <strong>{formatMoney(currentPrice)}</strong>
        </div>
        <div>
          <span className="meta-label">Gap</span>
          <strong>{formatSignedPct(((currentPrice - prevClose) / prevClose) * 100)}</strong>
        </div>
      </div>

      <div className="ticket-grid">
        <StatCard label="Strike" value={selectedOption?.strike ?? analysis.strike ?? '-'} detail="Selected contract" />
        <StatCard label="Expiry" value={selectedOption?.expiry ?? analysis.expiry ?? '-'} detail="Session window" />
        <StatCard label="Limit" value={formatMoney(analysis.option_price_entry?.limit ?? selectedOption?.mid)} detail="Suggested entry" tone="accent" />
        <StatCard label="Confidence" value={`${analysis.confidence}%`} detail="Model strength" tone={analysis.recommendation === 'LONG_CALL' ? 'bull' : analysis.recommendation === 'LONG_PUT' ? 'bear' : 'neutral'} />
      </div>

      <div className="risk-grid">
        <div className="risk-card">
          <span>Stop</span>
          <strong>{formatMoney(analysis.stop_loss?.value)}</strong>
        </div>
        <div className="risk-card">
          <span>Target</span>
          <strong>{formatMoney(analysis.take_profit?.value)}</strong>
        </div>
        <div className="risk-card">
          <span>Position size</span>
          <strong>{analysis.position_size_pct_of_capital}%</strong>
        </div>
        <div className="risk-card">
          <span>IV rank</span>
          <strong>{analysis.option_metrics?.iv_rank ?? '-'}%</strong>
        </div>
      </div>

      <div className="notes">
        <p>{analysis.notes}</p>
      </div>
    </div>
  )
}

function InsightList({ analysis }) {
  return (
    <div className="panel insight-panel">
      <SectionTitle eyebrow="Why this trade" title="Signals and catalysts" />
      <div className="insight-columns">
        <div>
          <h3>Technical</h3>
          <ul>
            {analysis.rationale?.technical?.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div>
          <h3>Fundamental</h3>
          <ul>
            {analysis.rationale?.fundamental?.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [symbol, setSymbol] = useState('AAPL')
  const [dataProvider, setDataProvider] = useState('live')
  const [providerStatus, setProviderStatus] = useState('live feed')
  const [candles, setCandles] = useState(fallbackCandles)
  const [chain, setChain] = useState(fallbackChain)
  const [analysis, setAnalysis] = useState(fallbackAnalysis)
  const [selectedExpiry, setSelectedExpiry] = useState('2026-05-08')
  const [selectedType, setSelectedType] = useState('call')
  const [selectedOption, setSelectedOption] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [morningScan, setMorningScan] = useState(fallbackMorningScan)
  const [assistantOpen, setAssistantOpen] = useState(false)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        setLoading(true)
        setError('')
        const scanRes = await fetch(`${baseUrl}/morning-scan?provider=${encodeURIComponent(dataProvider)}`)
        const scan = await scanRes.json()
        const snapshotRes = await fetch(`${baseUrl}/provider-data?symbol=${encodeURIComponent(symbol)}&provider=${encodeURIComponent(dataProvider)}`)
        const snapshot = await snapshotRes.json()
        const payload = {
          timestamp: snapshot.timestamp || new Date().toISOString(),
          market_state: 'pre-market',
          symbol,
          underlying_price: snapshot.underlying_price ?? 170.25,
          prev_close: snapshot.prev_close ?? 168.4,
          pre_market_price_range: snapshot.pre_market_price_range,
          pre_market_volume: snapshot.pre_market_volume,
          intraday_price_series: snapshot.intraday_price_series?.length ? snapshot.intraday_price_series : fallbackCandles,
          options_chain_snapshot: snapshot.options_chain_snapshot?.length ? snapshot.options_chain_snapshot : fallbackChain,
          fundamental_events: snapshot.fundamental_events || [],
          market_context: snapshot.market_context || null,
          account: { capital: 100000 }
        }

        const analyzeRes = await fetch(`${baseUrl}/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
        const result = await analyzeRes.json()
        if (!active) return

        const nextExpiry = payload.options_chain_snapshot?.[0]?.expiry || '2026-05-08'
        setMorningScan(scan.session ? scan : fallbackMorningScan)
        setProviderStatus(snapshot.options_chain_snapshot?.length ? `${dataProvider} live` : 'mock')
        setCandles(payload.intraday_price_series)
        setChain(payload.options_chain_snapshot)
        setAnalysis(result)
        setSelectedExpiry(nextExpiry)
        setSelectedType(result.recommendation === 'LONG_PUT' ? 'put' : 'call')
        setSelectedOption(payload.options_chain_snapshot?.find((row) => row.expiry === nextExpiry && row.type === (result.recommendation === 'LONG_PUT' ? 'put' : 'call')) || payload.options_chain_snapshot?.[0] || null)
      } catch (err) {
        if (!active) return
        setError('Using fallback demo data. Backend may be offline.')
        setMorningScan(fallbackMorningScan)
        setProviderStatus('fallback demo')
        setCandles(fallbackCandles)
        setChain(fallbackChain)
        setAnalysis(fallbackAnalysis)
        setSelectedOption(fallbackChain.find((row) => row.expiry === '2026-05-08' && row.type === 'call'))
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [symbol, dataProvider])

  const activeOptions = useMemo(
    () => chain.filter((row) => row.expiry === selectedExpiry && row.type === selectedType),
    [chain, selectedExpiry, selectedType]
  )

  useEffect(() => {
    if (!activeOptions.length) return
    if (!selectedOption || !activeOptions.some((row) => row.strike === selectedOption.strike && row.type === selectedOption.type)) {
      setSelectedOption(activeOptions[0])
    }
  }, [activeOptions, selectedOption])

  function handleRowSelect(row) {
    setSelectedOption(row)
    setSelectedExpiry(row.expiry)
    setSelectedType(row.type)
  }

  function handleExpirySelect(expiry) {
    setSelectedExpiry(expiry)
    const next = chain.find((item) => item.expiry === expiry && item.type === selectedType) || chain.find((item) => item.expiry === expiry)
    if (next) setSelectedOption(next)
  }

  const currentPrice = candles.at(-1)?.close || 0
  const prevClose = candles[0]?.close || 0
  const gap = prevClose ? ((currentPrice - prevClose) / prevClose) * 100 : 0

  function handleMorningSelect(symbolChoice) {
    setSymbol(symbolChoice)
  }

  return (
    <div className="app-shell">
      <div className="backdrop-blur" />
      <header className="masthead panel">
        <div className="masthead-copy">
          <div className="brand-row">
            <div className="brand-mark">OT</div>
            <div>
              <p className="eyebrow">Option Trading Analyzer</p>
              <h1>Pre-market and intraday options cockpit</h1>
            </div>
          </div>
          <p className="subtle">
            Scan a ticker, see the directional bias, and get a clean long call / long put setup with price, expiry, stop, and target.
          </p>
          <div className="status-row">
            <span className="status-pill bull">Backend connected</span>
            <span className="status-pill neutral">{providerStatus}</span>
            <span className="status-pill neutral">Gap {formatSignedPct(gap)}</span>
            <span className="status-pill neutral">Confidence {analysis.confidence}%</span>
          </div>
        </div>
        <div className="ticker-box">
          <label htmlFor="symbol">Ticker</label>
          <input id="symbol" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} />
            <label htmlFor="dataProvider">Source</label>
            <select id="dataProvider" value={dataProvider} onChange={(e) => setDataProvider(e.target.value)}>
              {dataProviders.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          <div className="quick-symbols">
            {quickSymbols.map((item) => (
              <button key={item} className={item === symbol ? 'quick-symbol active' : 'quick-symbol'} onClick={() => setSymbol(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>
      </header>

      {error ? <div className="banner warning">{error}</div> : null}
      {loading ? <div className="banner">Loading market snapshot...</div> : null}

      <main className="dashboard">
        <section className="left-col">
          <AIHeroStrip scan={morningScan} onSelectSymbol={handleMorningSelect} />
          <MorningScanPanel scan={morningScan} onSelectSymbol={handleMorningSelect} />
          <div className="panel summary-panel">
            <SectionTitle eyebrow="Live summary" title={`${symbol} market snapshot`} action={<span className={`status-pill ${analysis.recommendation === 'LONG_CALL' ? 'bull' : analysis.recommendation === 'LONG_PUT' ? 'bear' : 'neutral'}`}>{analysis.recommendation.replace('_', ' ')}</span>} />
            <div className="hero-stats">
              <StatCard label="Underlying" value={formatMoney(currentPrice)} detail="Last observed price" tone="accent" />
              <StatCard label="Prev close" value={formatMoney(prevClose)} detail="Reference price" />
              <StatCard label="Gap" value={formatSignedPct(gap)} detail="Overnight move" tone={gap >= 0 ? 'bull' : 'bear'} />
              <StatCard label="Spot limit" value={formatMoney(analysis.underlying_entry?.limit)} detail="Suggested entry" />
            </div>
          </div>

          <MiniChart candles={candles} analysis={analysis} />

          <InsightList analysis={analysis} />

          <MorningPlanPanel scan={morningScan} analysis={analysis} />
        </section>

        <section className="right-col">
          <TradeTicket analysis={analysis} selectedOption={selectedOption} providerStatus={providerStatus} currentPrice={currentPrice} prevClose={prevClose} />
          <OptionsTable
            chain={chain}
            expiry={selectedExpiry}
            selectedType={selectedType}
            onSelectType={setSelectedType}
            onSelectExpiry={handleExpirySelect}
            onSelectRow={handleRowSelect}
          />
          <div className="panel market-context-panel">
            <SectionTitle eyebrow="Market context" title="How to read the screen" />
            <p>
              The morning scan gives the pre-market direction first, and the ticker view confirms the exact trade. Use the scan to
              pick the stock, then use the ticket to choose the option.
            </p>
          </div>
        </section>
      </main>

      <AIAssistant
        open={assistantOpen}
        onToggleOpen={setAssistantOpen}
        context={{
          symbol,
          analysis,
          scan: morningScan,
          currentPrice,
          prevClose,
          selectedOption
        }}
      />
    </div>
  )
}
