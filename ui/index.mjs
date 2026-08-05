// Swamp Automation — KiroCrew App Dashboard
// Synthwave-themed visualization of swamp models, workflows, data, and serve status.
// Uses the host's React and app-sdk via window.__kirocrew_modules.

const React = window.__kirocrew_modules.react
const { useAppApi, useAppEvents } = window.__kirocrew_modules['@kirocrew/app-sdk']
const { Waves, Activity, Database, GitBranch, Server, RefreshCw, Play, Circle, CheckCircle, XCircle, Clock, Zap } = window.__kirocrew_modules['lucide-react']

const { useState, useEffect, useRef, useCallback, createElement: h, Fragment } = React

// ── Swamp Club Theme (from swamp-club.com) ───────────────────────────────────
const THEME = {
  bg: '#080808',
  bgCard: '#0d0d0d',
  bgCardHover: '#121212',
  border: '#1a1a1a',
  borderGlow: '#39ff1440',
  neonGreen: '#39ff14',
  neonCyan: '#00ffff',
  neonMagenta: '#ff00ff',
  neonOrange: '#fb923c',
  neonAmber: '#fbbf24',
  textPrimary: '#e0e0e0',
  textMuted: '#777',
  textDim: '#444',
  fontHud: "'Chakra Petch', 'JetBrains Mono', monospace",
  fontMono: "'JetBrains Mono', 'SF Mono', monospace",
}

// ── Utility ──────────────────────────────────────────────────────────────────

function timeAgo(ts) {
  if (!ts) return '—'
  const diff = Date.now() - new Date(ts).getTime()
  if (diff < 60000) return 'just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  return `${Math.floor(diff / 86400000)}d ago`
}

function statusColor(status) {
  if (!status) return THEME.textMuted
  const s = status.toLowerCase()
  if (s === 'running' || s === 'active' || s === 'success' || s === 'completed') return THEME.neonGreen
  if (s === 'failed' || s === 'error') return '#ff3c3c'
  if (s === 'pending' || s === 'queued' || s === 'waiting') return THEME.neonAmber
  if (s === 'stopped' || s === 'idle') return THEME.textMuted
  return THEME.neonCyan
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  root: {
    background: THEME.bg,
    minHeight: '100vh',
    fontFamily: THEME.fontHud,
    color: THEME.textPrimary,
    position: 'relative',
    overflow: 'hidden',
  },
  scanlines: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(57,255,20,0.012) 2px, rgba(57,255,20,0.012) 4px)',
    zIndex: 1,
  },
  content: {
    position: 'relative',
    zIndex: 2,
    padding: '1.5rem',
    maxWidth: '1400px',
    margin: '0 auto',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '1.5rem',
    borderBottom: `1px solid ${THEME.border}`,
    paddingBottom: '1rem',
  },
  titleRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  title: {
    fontSize: '1.5rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    color: THEME.neonGreen,
    textShadow: `0 0 8px ${THEME.neonGreen}40`,
    margin: 0,
  },
  subtitle: {
    fontSize: '0.7rem',
    color: THEME.textMuted,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    marginTop: '0.25rem',
  },
  refreshBtn: {
    background: 'none',
    border: `1px solid ${THEME.border}`,
    borderRadius: '4px',
    color: THEME.textMuted,
    padding: '0.4rem 0.6rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.7rem',
    fontFamily: THEME.fontMono,
    transition: 'all 0.2s',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))',
    gap: '1rem',
  },
  section: {
    background: THEME.bgCard,
    border: `1px solid ${THEME.border}`,
    borderRadius: '6px',
    padding: '1rem',
    position: 'relative',
    overflow: 'hidden',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '0.75rem',
    paddingBottom: '0.5rem',
    borderBottom: `1px solid ${THEME.border}`,
  },
  sectionTitle: {
    fontSize: '0.75rem',
    fontWeight: 600,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: THEME.textPrimary,
    margin: 0,
  },
  sectionCount: {
    fontSize: '0.65rem',
    color: THEME.textMuted,
    marginLeft: 'auto',
    fontFamily: THEME.fontMono,
  },
  list: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    maxHeight: '320px',
    overflowY: 'auto',
  },
  listItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.5rem 0.4rem',
    borderBottom: `1px solid ${THEME.border}`,
    fontSize: '0.78rem',
    fontFamily: THEME.fontMono,
  },
  itemName: {
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  itemMeta: {
    fontSize: '0.65rem',
    color: THEME.textMuted,
    whiteSpace: 'nowrap',
  },
  statusDot: (color) => ({
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: color,
    boxShadow: `0 0 4px ${color}`,
    flexShrink: 0,
  }),
  badge: (color) => ({
    fontSize: '0.6rem',
    padding: '0.15rem 0.4rem',
    borderRadius: '3px',
    background: `${color}18`,
    color: color,
    border: `1px solid ${color}30`,
    fontFamily: THEME.fontMono,
    whiteSpace: 'nowrap',
  }),
  emptyState: {
    textAlign: 'center',
    padding: '2rem 1rem',
    color: THEME.textDim,
    fontSize: '0.75rem',
    fontStyle: 'italic',
  },
  statRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    gap: '0.75rem',
    marginBottom: '1rem',
  },
  statCard: {
    background: THEME.bgCard,
    border: `1px solid ${THEME.border}`,
    borderRadius: '6px',
    padding: '0.75rem',
    textAlign: 'center',
  },
  statValue: {
    fontSize: '1.5rem',
    fontWeight: 700,
    fontFamily: THEME.fontMono,
  },
  statLabel: {
    fontSize: '0.6rem',
    color: THEME.textMuted,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    marginTop: '0.25rem',
  },
  glowBar: (color) => ({
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '2px',
    background: `linear-gradient(to right, transparent, ${color}, transparent)`,
    boxShadow: `0 0 8px ${color}40`,
  }),
}

// ── Components ───────────────────────────────────────────────────────────────

function StatCard({ value, label, color }) {
  return h('div', { style: styles.statCard },
    h('div', { style: { ...styles.statValue, color } }, value),
    h('div', { style: styles.statLabel }, label),
  )
}

function Section({ title, icon, color, count, children }) {
  return h('div', { style: styles.section },
    h('div', { style: styles.glowBar(color) }),
    h('div', { style: styles.sectionHeader },
      h(icon, { size: 14, color }),
      h('h3', { style: styles.sectionTitle }, title),
      count != null && h('span', { style: styles.sectionCount }, count),
    ),
    children,
  )
}

function ModelsList({ models }) {
  if (!models || models.length === 0) {
    return h('div', { style: styles.emptyState }, 'No models found. Run swamp model create to get started.')
  }
  return h('ul', { style: styles.list },
    models.map((m, i) => h('li', { key: i, style: styles.listItem },
      h('div', { style: styles.statusDot(statusColor(m.status)) }),
      h('span', { style: styles.itemName }, m.name),
      m.type && h('span', { style: styles.badge(THEME.neonCyan) }, m.type),
      m.lastRun && h('span', { style: styles.itemMeta }, timeAgo(m.lastRun)),
    ))
  )
}

function WorkflowsList({ workflows }) {
  if (!workflows || workflows.length === 0) {
    return h('div', { style: styles.emptyState }, 'No workflows defined. Use swamp workflow create to author one.')
  }
  return h('ul', { style: styles.list },
    workflows.map((w, i) => h('li', { key: i, style: styles.listItem },
      h('div', { style: styles.statusDot(statusColor(w.lastStatus)) }),
      h('span', { style: styles.itemName }, w.name),
      w.jobs && h('span', { style: styles.badge(THEME.neonMagenta) }, `${w.jobs} jobs`),
      w.lastRun && h('span', { style: styles.itemMeta }, timeAgo(w.lastRun)),
    ))
  )
}

function DataList({ data }) {
  if (!data || data.length === 0) {
    return h('div', { style: styles.emptyState }, 'No data snapshots. Run a model method to produce versioned output.')
  }
  return h('ul', { style: styles.list },
    data.map((d, i) => h('li', { key: i, style: styles.listItem },
      h(Database, { size: 11, color: THEME.neonAmber }),
      h('span', { style: styles.itemName }, d.name || d.model),
      d.type && h('span', { style: styles.badge(THEME.neonOrange) }, d.type),
      d.versions && h('span', { style: styles.itemMeta }, `v${d.versions}`),
      d.createdAt && h('span', { style: styles.itemMeta }, timeAgo(d.createdAt)),
    ))
  )
}

function ServeStatus({ serve }) {
  if (!serve || !serve.running) {
    return h('div', { style: styles.emptyState }, 'Serve not running. Start with: swamp serve')
  }
  return h('div', null,
    h('div', { style: { ...styles.listItem, borderBottom: 'none' } },
      h('div', { style: styles.statusDot(THEME.neonGreen) }),
      h('span', { style: { ...styles.itemName, color: THEME.neonGreen } }, 'ONLINE'),
      serve.port && h('span', { style: styles.badge(THEME.neonCyan) }, `:${serve.port}`),
      serve.uptime && h('span', { style: styles.itemMeta }, serve.uptime),
    ),
    serve.grants && h('div', { style: { fontSize: '0.7rem', color: THEME.textMuted, padding: '0.25rem 0.4rem' } },
      `${serve.grants} active grant${serve.grants !== 1 ? 's' : ''}`
    ),
    serve.scheduledWorkflows != null && h('div', { style: { fontSize: '0.7rem', color: THEME.textMuted, padding: '0.25rem 0.4rem' } },
      `${serve.scheduledWorkflows} scheduled workflow${serve.scheduledWorkflows !== 1 ? 's' : ''}`
    ),
  )
}

function RecentRuns({ runs }) {
  if (!runs || runs.length === 0) {
    return h('div', { style: styles.emptyState }, 'No recent runs.')
  }
  return h('ul', { style: styles.list },
    runs.map((r, i) => {
      const icon = r.status === 'success' ? CheckCircle :
                   r.status === 'failed' ? XCircle :
                   r.status === 'running' ? Play : Clock
      const color = statusColor(r.status)
      return h('li', { key: i, style: styles.listItem },
        h(icon, { size: 12, color }),
        h('span', { style: styles.itemName }, r.label),
        h('span', { style: styles.badge(color) }, r.status),
        r.duration && h('span', { style: styles.itemMeta }, r.duration),
        r.timestamp && h('span', { style: styles.itemMeta }, timeAgo(r.timestamp)),
      )
    })
  )
}

function ExtensionsList({ extensions }) {
  if (!extensions || extensions.length === 0) {
    return h('div', { style: styles.emptyState }, 'No extensions installed. Search with: swamp extension search')
  }
  return h('ul', { style: styles.list },
    extensions.map((e, i) => h('li', { key: i, style: styles.listItem },
      h(Zap, { size: 11, color: THEME.neonMagenta }),
      h('span', { style: styles.itemName }, e.name),
      e.version && h('span', { style: styles.itemMeta }, `v${e.version}`),
    ))
  )
}

// ── Data fetching ────────────────────────────────────────────────────────────

function useSwampData(api) {
  const [state, setState] = useState({
    models: [],
    workflows: [],
    data: [],
    runs: [],
    extensions: [],
    serve: null,
    loading: true,
    lastRefresh: null,
    error: null,
  })

  const refresh = useCallback(async () => {
    setState(s => ({ ...s, loading: true, error: null }))
    try {
      // Fetch all swamp state via the app backend (or direct API if backend exists)
      // For now, call the status endpoint which aggregates swamp state
      let result
      try {
        const res = await api.get('/apps/swamp-automation/api/status')
        result = res
      } catch {
        // No backend — fall back to empty state (agent will populate via chat)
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
      setState(s => ({ ...s, loading: false, error: err.message || 'Failed to fetch' }))
    }
  }, [api])

  useEffect(() => { refresh() }, [refresh])

  return { ...state, refresh }
}

// ── Main App ─────────────────────────────────────────────────────────────────

function SwampDashboard() {
  const api = useAppApi()
  const { models, workflows, data, runs, extensions, serve, loading, lastRefresh, error, refresh } = useSwampData(api)

  const totalModels = models.length
  const activeRuns = runs.filter(r => r.status === 'running').length
  const totalData = data.length
  const serveOnline = serve && serve.running

  return h('div', { style: styles.root },
    // Scanlines overlay
    h('div', { style: styles.scanlines }),

    h('div', { style: styles.content },
      // Header
      h('div', { style: styles.header },
        h('div', null,
          h('div', { style: styles.titleRow },
            h(Waves, { size: 22, color: THEME.neonGreen }),
            h('h1', { style: styles.title }, 'Swamp'),
          ),
          h('div', { style: styles.subtitle }, 'deterministic automation for ai agents'),
        ),
        h('button', {
          style: styles.refreshBtn,
          onClick: refresh,
          onMouseOver: (e) => { e.currentTarget.style.borderColor = THEME.neonGreen; e.currentTarget.style.color = THEME.neonGreen },
          onMouseOut: (e) => { e.currentTarget.style.borderColor = THEME.border; e.currentTarget.style.color = THEME.textMuted },
        },
          h(RefreshCw, { size: 12, className: loading ? 'animate-spin' : '' }),
          lastRefresh ? timeAgo(lastRefresh.toISOString()) : 'refresh',
        ),
      ),

      // Error banner
      error && h('div', {
        style: {
          background: '#ff3c3c12',
          border: '1px solid #ff3c3c30',
          borderRadius: '4px',
          padding: '0.5rem 0.75rem',
          marginBottom: '1rem',
          fontSize: '0.75rem',
          color: '#ff3c3c',
          fontFamily: THEME.fontMono,
        }
      }, error),

      // Stats row
      h('div', { style: styles.statRow },
        h(StatCard, { value: totalModels, label: 'Models', color: THEME.neonGreen }),
        h(StatCard, { value: workflows.length, label: 'Workflows', color: THEME.neonMagenta }),
        h(StatCard, { value: totalData, label: 'Data Snapshots', color: THEME.neonAmber }),
        h(StatCard, { value: activeRuns, label: 'Active Runs', color: THEME.neonCyan }),
        h(StatCard, { value: serveOnline ? 'ON' : 'OFF', label: 'Serve', color: serveOnline ? THEME.neonGreen : THEME.textDim }),
      ),

      // Main grid
      h('div', { style: styles.grid },
        // Models
        h(Section, { title: 'Models', icon: Activity, color: THEME.neonGreen, count: `${totalModels}` },
          h(ModelsList, { models }),
        ),

        // Workflows
        h(Section, { title: 'Workflows', icon: GitBranch, color: THEME.neonMagenta, count: `${workflows.length}` },
          h(WorkflowsList, { workflows }),
        ),

        // Recent Runs
        h(Section, { title: 'Recent Runs', icon: Play, color: THEME.neonCyan, count: `${runs.length}` },
          h(RecentRuns, { runs }),
        ),

        // Data
        h(Section, { title: 'Data', icon: Database, color: THEME.neonAmber, count: `${totalData}` },
          h(DataList, { data }),
        ),

        // Serve
        h(Section, { title: 'Serve', icon: Server, color: serveOnline ? THEME.neonGreen : THEME.textMuted },
          h(ServeStatus, { serve }),
        ),

        // Extensions
        h(Section, { title: 'Extensions', icon: Zap, color: THEME.neonMagenta, count: `${extensions.length}` },
          h(ExtensionsList, { extensions }),
        ),
      ),
    ),
  )
}

// ── Export ────────────────────────────────────────────────────────────────────
export default SwampDashboard
