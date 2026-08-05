// Swamp Automation — KiroCrew App Dashboard
// Visual language: swamp-club.com — no rounded corners, Orbitron headings,
// Chakra Petch HUD labels, JetBrains Mono data, border glow on hover.

const React = window.__kirocrew_modules.react
const { useAppApi } = window.__kirocrew_modules['@kirocrew/app-sdk']
const { Activity, Database, GitBranch, Server, RefreshCw, Play, CheckCircle, XCircle, Clock, Zap } = window.__kirocrew_modules['lucide-react']

const { useState, useEffect, useCallback, createElement: h } = React

// ── Theme ────────────────────────────────────────────────────────────────────
const T = {
  bg: '#000000',
  cardBg: 'rgba(0,0,0,0.8)',
  border: 'rgba(57,255,20,0.3)',
  borderHover: 'rgba(57,255,20,0.6)',
  green: '#39ff14',
  cyan: '#22d3ee',
  pink: '#ec4899',
  fuchsia: '#d946ef',
  yellow: '#fde047',
  orange: '#fb923c',
  white: '#ffffff',
  muted: '#9ca3af',
  label: '#d1d5db',
  dim: '#4b5563',
  fontOrbitron: "'Orbitron', monospace",
  fontHud: "'Chakra Petch', sans-serif",
  fontMono: "'JetBrains Mono', 'SF Mono', monospace",
}

function timeAgo(ts) {
  if (!ts) return '—'
  const diff = Date.now() - new Date(ts).getTime()
  if (diff < 60000) return 'now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`
  return `${Math.floor(diff / 86400000)}d`
}

function statusColor(status) {
  if (!status) return T.muted
  const s = status.toLowerCase()
  if (s === 'running' || s === 'active' || s === 'success' || s === 'completed' || s === 'succeeded') return T.green
  if (s === 'failed' || s === 'error') return '#ef4444'
  if (s === 'pending' || s === 'queued' || s === 'waiting') return T.yellow
  return T.muted
}

// ── Styles (matching swamp-club.com) ─────────────────────────────────────────

const s = {
  root: {
    background: T.bg,
    minHeight: '100vh',
    color: T.green,
    fontFamily: T.fontMono,
    overflowX: 'hidden',
    position: 'relative',
  },
  scanlines: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(57,255,20,0.015) 2px, rgba(57,255,20,0.015) 4px)',
    zIndex: 1,
  },
  content: {
    position: 'relative',
    zIndex: 2,
    padding: '3rem 1.5rem',
    maxWidth: '1240px',
    margin: '0 auto',
  },
  // Header — Orbitron, like the manual page title
  header: {
    marginBottom: '2rem',
  },
  title: {
    fontFamily: T.fontOrbitron,
    fontSize: '2rem',
    fontWeight: 900,
    letterSpacing: '0.05em',
    color: T.green,
    margin: 0,
    lineHeight: 1,
  },
  subtitle: {
    fontFamily: T.fontMono,
    fontSize: '0.875rem',
    color: T.muted,
    marginTop: '0.75rem',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  refreshBtn: {
    background: 'rgba(57,255,20,0.1)',
    border: '1px solid rgba(57,255,20,0.5)',
    color: T.green,
    padding: '0.5rem 1rem',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    fontSize: '0.6875rem',
    fontFamily: T.fontHud,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    transition: 'all 0.2s',
    borderRadius: 0,
  },
  // Divider — the gradient hr from swamp-club
  divider: {
    height: '1px',
    background: 'linear-gradient(to right, rgba(57,255,20,0.3), rgba(236,72,153,0.3), rgba(34,211,238,0.3))',
    border: 'none',
    margin: '2rem 0',
  },
  // Stat strip
  statStrip: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
    gap: '1px',
    background: T.border,
    marginBottom: '2.5rem',
  },
  statCell: {
    background: T.cardBg,
    padding: '1rem',
    textAlign: 'center',
  },
  statValue: {
    fontFamily: T.fontOrbitron,
    fontSize: '1.5rem',
    fontWeight: 700,
    lineHeight: 1,
  },
  statLabel: {
    fontFamily: T.fontHud,
    fontSize: '0.625rem',
    color: T.muted,
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    marginTop: '0.5rem',
  },
  // Sections
  sectionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
    gap: '1.5rem',
  },
  section: {
    background: T.cardBg,
    border: `1px solid ${T.border}`,
    transition: 'border-color 0.2s',
    padding: '1.25rem',
  },
  sectionLabel: (color) => ({
    fontFamily: T.fontHud,
    fontSize: '0.625rem',
    fontWeight: 500,
    textTransform: 'uppercase',
    letterSpacing: '0.15em',
    color: color,
    marginBottom: '1rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  }),
  sectionCount: {
    marginLeft: 'auto',
    fontFamily: T.fontMono,
    fontSize: '0.6875rem',
    color: T.muted,
    letterSpacing: '0.05em',
  },
  // List items — full-width, no rounding, border-bottom
  list: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    maxHeight: '300px',
    overflowY: 'auto',
  },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.625rem 0',
    borderBottom: '1px solid rgba(57,255,20,0.1)',
    fontSize: '0.8125rem',
    fontFamily: T.fontMono,
    color: T.muted,
  },
  itemName: {
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: T.label,
  },
  itemMeta: {
    fontSize: '0.6875rem',
    color: T.dim,
    whiteSpace: 'nowrap',
    fontFamily: T.fontMono,
  },
  dot: (color) => ({
    width: '5px',
    height: '5px',
    background: color,
    boxShadow: `0 0 4px ${color}`,
    flexShrink: 0,
  }),
  tag: (color) => ({
    fontSize: '0.6rem',
    padding: '0.125rem 0.375rem',
    background: `${color}15`,
    color: color,
    border: `1px solid ${color}30`,
    fontFamily: T.fontMono,
    whiteSpace: 'nowrap',
    letterSpacing: '0.02em',
  }),
  empty: {
    padding: '1.5rem 0',
    color: T.dim,
    fontSize: '0.8125rem',
    fontStyle: 'italic',
    fontFamily: T.fontMono,
  },
}

// ── Components ───────────────────────────────────────────────────────────────

function StatCell({ value, label, color }) {
  return h('div', { style: s.statCell },
    h('div', { style: { ...s.statValue, color } }, value),
    h('div', { style: s.statLabel }, label),
  )
}

function Section({ label, icon, color, count, children }) {
  return h('div', { style: s.section },
    h('div', { style: s.sectionLabel(color) },
      h(icon, { size: 12 }),
      label,
      count != null && h('span', { style: s.sectionCount }, count),
    ),
    children,
  )
}

function ModelsList({ models }) {
  if (!models.length) return h('div', { style: s.empty }, 'No models.')
  return h('ul', { style: s.list },
    models.map((m, i) => h('li', { key: i, style: s.listItem },
      h('div', { style: s.dot(statusColor(m.status)) }),
      h('span', { style: s.itemName }, m.name),
      m.type && h('span', { style: s.tag(T.cyan) }, m.type),
      m.lastRun && h('span', { style: s.itemMeta }, timeAgo(m.lastRun)),
    ))
  )
}

function WorkflowsList({ workflows }) {
  if (!workflows.length) return h('div', { style: s.empty }, 'No workflows.')
  return h('ul', { style: s.list },
    workflows.map((w, i) => h('li', { key: i, style: s.listItem },
      h('div', { style: s.dot(statusColor(w.lastStatus)) }),
      h('span', { style: s.itemName }, w.name),
      w.jobs && h('span', { style: s.tag(T.fuchsia) }, `${w.jobs} jobs`),
      w.lastRun && h('span', { style: s.itemMeta }, timeAgo(w.lastRun)),
    ))
  )
}

function DataList({ data }) {
  if (!data.length) return h('div', { style: s.empty }, 'No data snapshots.')
  return h('ul', { style: s.list },
    data.map((d, i) => h('li', { key: i, style: s.listItem },
      h(Database, { size: 10, color: T.yellow }),
      h('span', { style: s.itemName }, d.name || d.model),
      d.type && h('span', { style: s.tag(T.orange) }, d.type),
      d.versions && h('span', { style: s.itemMeta }, `v${d.versions}`),
      d.createdAt && h('span', { style: s.itemMeta }, timeAgo(d.createdAt)),
    ))
  )
}

function RunsList({ runs }) {
  if (!runs.length) return h('div', { style: s.empty }, 'No recent runs.')
  return h('ul', { style: s.list },
    runs.map((r, i) => {
      const icon = r.status === 'succeeded' || r.status === 'success' ? CheckCircle
        : r.status === 'failed' ? XCircle
        : r.status === 'running' ? Play : Clock
      const color = statusColor(r.status)
      return h('li', { key: i, style: s.listItem },
        h(icon, { size: 10, color }),
        h('span', { style: s.itemName }, r.label),
        h('span', { style: s.tag(color) }, r.status),
        r.duration && h('span', { style: s.itemMeta }, r.duration),
        r.timestamp && h('span', { style: s.itemMeta }, timeAgo(r.timestamp)),
      )
    })
  )
}

function ServeStatus({ serve }) {
  if (!serve || !serve.running) {
    return h('div', { style: s.empty }, 'Serve not running.')
  }
  return h('div', { style: { ...s.listItem, borderBottom: 'none', padding: '0.5rem 0' } },
    h('div', { style: s.dot(T.green) }),
    h('span', { style: { ...s.itemName, color: T.green } }, 'ONLINE'),
    serve.port && h('span', { style: s.tag(T.cyan) }, `:${serve.port}`),
  )
}

function ExtensionsList({ extensions }) {
  if (!extensions.length) return h('div', { style: s.empty }, 'No extensions installed.')
  return h('ul', { style: s.list },
    extensions.map((e, i) => h('li', { key: i, style: s.listItem },
      h(Zap, { size: 10, color: T.fuchsia }),
      h('span', { style: s.itemName }, e.name),
      e.version && h('span', { style: s.itemMeta }, e.version),
    ))
  )
}

// ── Data fetching ────────────────────────────────────────────────────────────

function useSwampData(api) {
  const [state, setState] = useState({
    models: [], workflows: [], data: [], runs: [], extensions: [], serve: null,
    loading: true, lastRefresh: null, error: null,
  })

  const refresh = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }))
    try {
      let result
      try {
        result = await api.get('/apps/swamp-automation/api/status')
      } catch {
        result = { models: [], workflows: [], data: [], runs: [], extensions: [], serve: null }
      }
      setState({
        models: result.models || [],
        workflows: result.workflows || [],
        data: result.data || [],
        runs: result.runs || [],
        extensions: result.extensions || [],
        serve: result.serve || null,
        loading: false,
        lastRefresh: new Date(),
        error: null,
      })
    } catch (err) {
      setState(prev => ({ ...prev, loading: false, error: err.message || 'fetch failed' }))
    }
  }, [api])

  useEffect(() => { refresh() }, [refresh])
  return { ...state, refresh }
}

// ── App ──────────────────────────────────────────────────────────────────────

function SwampDashboard() {
  const api = useAppApi()
  const { models, workflows, data, runs, extensions, serve, loading, lastRefresh, refresh } = useSwampData(api)

  const serveOn = serve && serve.running

  return h('div', { style: s.root },
    h('div', { style: s.scanlines }),
    h('div', { style: s.content },

      // Header
      h('div', { style: s.headerRow },
        h('div', { style: s.header },
          h('h1', { style: s.title }, 'SWAMP'),
          h('p', { style: s.subtitle }, 'deterministic automation for ai agents'),
        ),
        h('button', {
          style: s.refreshBtn,
          onClick: refresh,
          onMouseOver: (e) => { e.currentTarget.style.background = 'rgba(57,255,20,0.2)' },
          onMouseOut: (e) => { e.currentTarget.style.background = 'rgba(57,255,20,0.1)' },
        },
          h(RefreshCw, { size: 11 }),
          lastRefresh ? timeAgo(lastRefresh.toISOString()) : 'refresh',
        ),
      ),

      // Gradient divider
      h('hr', { style: s.divider }),

      // Stat strip
      h('div', { style: s.statStrip },
        h(StatCell, { value: models.length, label: 'Models', color: T.green }),
        h(StatCell, { value: workflows.length, label: 'Workflows', color: T.fuchsia }),
        h(StatCell, { value: data.length, label: 'Data', color: T.yellow }),
        h(StatCell, { value: runs.length, label: 'Runs', color: T.cyan }),
        h(StatCell, { value: extensions.length, label: 'Extensions', color: T.orange }),
        h(StatCell, { value: serveOn ? 'ON' : 'OFF', label: 'Serve', color: serveOn ? T.green : T.dim }),
      ),

      // Section grid
      h('div', { style: s.sectionGrid },
        h(Section, { label: 'Models', icon: Activity, color: T.green, count: `${models.length}` },
          h(ModelsList, { models }),
        ),
        h(Section, { label: 'Workflows', icon: GitBranch, color: T.fuchsia, count: `${workflows.length}` },
          h(WorkflowsList, { workflows }),
        ),
        h(Section, { label: 'Recent Runs', icon: Play, color: T.cyan, count: `${runs.length}` },
          h(RunsList, { runs }),
        ),
        h(Section, { label: 'Data', icon: Database, color: T.yellow, count: `${data.length}` },
          h(DataList, { data }),
        ),
        h(Section, { label: 'Serve', icon: Server, color: serveOn ? T.green : T.muted },
          h(ServeStatus, { serve }),
        ),
        h(Section, { label: 'Extensions', icon: Zap, color: T.orange, count: `${extensions.length}` },
          h(ExtensionsList, { extensions }),
        ),
      ),
    ),
  )
}

export default SwampDashboard
