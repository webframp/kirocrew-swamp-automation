// Swamp Automation — KiroCrew App
// Two views: Dashboard (status board) and Ecosystem (pixel-art swamp world)

const React = window.__kirocrew_modules.react
const { useAppApi } = window.__kirocrew_modules['@kirocrew/app-sdk']
const { Activity, Database, GitBranch, Server, RefreshCw, Play,
  CheckCircle, XCircle, Clock, Zap } = window.__kirocrew_modules['lucide-react']

const { useState, useEffect, useCallback, createElement: h } = React

// ── Theme (shared via window for ecosystem module) ───────────────────────────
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
window.__swampTheme = T


// ── Utilities ────────────────────────────────────────────────────────────────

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
      try { result = await api.get('/apps/swamp-automation/api/status') }
      catch { result = { models: [], workflows: [], data: [], runs: [], extensions: [], serve: null } }
      setState({
        models: result.models || [], workflows: result.workflows || [],
        data: result.data || [], runs: result.runs || [],
        extensions: result.extensions || [], serve: result.serve || null,
        loading: false, lastRefresh: new Date(), error: null,
      })
    } catch (err) {
      setState(prev => ({ ...prev, loading: false, error: err.message || 'fetch failed' }))
    }
  }, [api])
  useEffect(() => { refresh() }, [refresh])
  return { ...state, refresh }
}


// ══════════════════════════════════════════════════════════════════════════════
// DASHBOARD VIEW
// ══════════════════════════════════════════════════════════════════════════════

const ds = {
  statStrip: { display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(120px, 1fr))', gap:'1px', background:T.border, marginBottom:'2rem' },
  statCell: { background:T.cardBg, padding:'0.75rem', textAlign:'center' },
  statValue: { fontFamily:T.fontOrbitron, fontSize:'1.25rem', fontWeight:700, lineHeight:1 },
  statLabel: { fontFamily:T.fontHud, fontSize:'0.6rem', color:T.muted, textTransform:'uppercase', letterSpacing:'0.1em', marginTop:'0.4rem' },
  sectionGrid: { display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(380px, 1fr))', gap:'1.25rem' },
  section: { background:T.cardBg, border:`1px solid ${T.border}`, padding:'1rem' },
  sectionLabel: (c) => ({ fontFamily:T.fontHud, fontSize:'0.6rem', fontWeight:500, textTransform:'uppercase', letterSpacing:'0.15em', color:c, marginBottom:'0.75rem', display:'flex', alignItems:'center', gap:'0.5rem' }),
  sectionCount: { marginLeft:'auto', fontFamily:T.fontMono, fontSize:'0.65rem', color:T.muted },
  list: { listStyle:'none', padding:0, margin:0, maxHeight:'280px', overflowY:'auto' },
  li: { display:'flex', alignItems:'center', gap:'0.6rem', padding:'0.5rem 0', borderBottom:'1px solid rgba(57,255,20,0.1)', fontSize:'0.78rem', fontFamily:T.fontMono, color:T.muted },
  name: { flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', color:T.label },
  meta: { fontSize:'0.65rem', color:T.dim, whiteSpace:'nowrap' },
  dot: (c) => ({ width:'5px', height:'5px', background:c, boxShadow:`0 0 4px ${c}`, flexShrink:0 }),
  tag: (c) => ({ fontSize:'0.58rem', padding:'0.1rem 0.35rem', background:`${c}15`, color:c, border:`1px solid ${c}30`, fontFamily:T.fontMono, whiteSpace:'nowrap' }),
  empty: { padding:'1.25rem 0', color:T.dim, fontSize:'0.78rem', fontStyle:'italic' },
}

function DashboardView({ models, workflows, data, runs, extensions, serve }) {
  const serveOn = serve && serve.running
  const Sec = ({ label, icon, color, count, children }) => h('div', { style: ds.section },
    h('div', { style: ds.sectionLabel(color) }, h(icon, { size:11 }), label, count != null && h('span', { style: ds.sectionCount }, count)),
    children)

  return h('div', null,
    h('div', { style: ds.statStrip },
      ...[['Models', models.length, T.green], ['Workflows', workflows.length, T.fuchsia],
          ['Data', data.length, T.yellow], ['Runs', runs.length, T.cyan],
          ['Extensions', extensions.length, T.orange], ['Serve', serveOn?'ON':'OFF', serveOn?T.green:T.dim]
      ].map(([l,v,c],i) => h('div', { key:i, style:ds.statCell }, h('div',{style:{...ds.statValue,color:c}},v), h('div',{style:ds.statLabel},l)))
    ),
    h('div', { style: ds.sectionGrid },
      h(Sec, { label:'Models', icon:Activity, color:T.green, count:`${models.length}` },
        !models.length ? h('div',{style:ds.empty},'No models.') :
        h('ul',{style:ds.list}, models.map((m,i) => h('li',{key:i,style:ds.li}, h('div',{style:ds.dot(statusColor(m.status))}), h('span',{style:ds.name},m.name), m.type&&h('span',{style:ds.tag(T.cyan)},m.type), m.lastRun&&h('span',{style:ds.meta},timeAgo(m.lastRun)))))),
      h(Sec, { label:'Workflows', icon:GitBranch, color:T.fuchsia, count:`${workflows.length}` },
        !workflows.length ? h('div',{style:ds.empty},'No workflows.') :
        h('ul',{style:ds.list}, workflows.map((w,i) => h('li',{key:i,style:ds.li}, h('div',{style:ds.dot(statusColor(w.lastStatus))}), h('span',{style:ds.name},w.name), w.jobs&&h('span',{style:ds.tag(T.fuchsia)},`${w.jobs} jobs`), w.lastRun&&h('span',{style:ds.meta},timeAgo(w.lastRun)))))),
      h(Sec, { label:'Recent Runs', icon:Play, color:T.cyan, count:`${runs.length}` },
        !runs.length ? h('div',{style:ds.empty},'No runs.') :
        h('ul',{style:ds.list}, runs.map((r,i) => { const c=statusColor(r.status); const ic=r.status==='succeeded'||r.status==='success'?CheckCircle:r.status==='failed'?XCircle:Clock; return h('li',{key:i,style:ds.li}, h(ic,{size:10,color:c}), h('span',{style:ds.name},r.label), h('span',{style:ds.tag(c)},r.status), r.timestamp&&h('span',{style:ds.meta},timeAgo(r.timestamp)))}))),
      h(Sec, { label:'Data', icon:Database, color:T.yellow, count:`${data.length}` },
        !data.length ? h('div',{style:ds.empty},'No data.') :
        h('ul',{style:ds.list}, data.map((d,i) => h('li',{key:i,style:ds.li}, h(Database,{size:10,color:T.yellow}), h('span',{style:ds.name},d.name||d.model), d.type&&h('span',{style:ds.tag(T.orange)},d.type), d.createdAt&&h('span',{style:ds.meta},timeAgo(d.createdAt)))))),
      h(Sec, { label:'Serve', icon:Server, color:serveOn?T.green:T.muted },
        !serveOn ? h('div',{style:ds.empty},'Serve not running.') :
        h('div',{style:{...ds.li,borderBottom:'none'}}, h('div',{style:ds.dot(T.green)}), h('span',{style:{...ds.name,color:T.green}},'ONLINE'), serve.port&&h('span',{style:ds.tag(T.cyan)},`:${serve.port}`))),
      h(Sec, { label:'Extensions', icon:Zap, color:T.orange, count:`${extensions.length}` },
        !extensions.length ? h('div',{style:ds.empty},'No extensions.') :
        h('ul',{style:ds.list}, extensions.map((e,i) => h('li',{key:i,style:ds.li}, h(Zap,{size:10,color:T.fuchsia}), h('span',{style:ds.name},e.name), e.version&&h('span',{style:ds.meta},e.version))))),
    ),
  )
}


// ══════════════════════════════════════════════════════════════════════════════
// ECOSYSTEM VIEW (imported from ecosystem.mjs)
// ══════════════════════════════════════════════════════════════════════════════

// Dynamic import since ecosystem.mjs uses window.__swampTheme
let EcosystemView = null
let ecosystemLoaded = false

function EcosystemLoader(props) {
  const [Eco, setEco] = useState(null)
  useEffect(() => {
    if (ecosystemLoaded && EcosystemView) {
      setEco(() => EcosystemView)
      return
    }
    import('./ecosystem.mjs').then(mod => {
      EcosystemView = mod.EcosystemView
      ecosystemLoaded = true
      setEco(() => mod.EcosystemView)
    }).catch(err => {
      console.error('[swamp-automation] Failed to load ecosystem:', err)
    })
  }, [])

  if (!Eco) return h('div', { style: { color: T.muted, fontFamily: T.fontMono, fontSize: '0.8rem', padding: '2rem', textAlign: 'center' } }, 'Loading ecosystem...')
  return h(Eco, props)
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════════════════════════

const appStyles = {
  root: { background: T.bg, minHeight: '100vh', color: T.green, fontFamily: T.fontMono, position: 'relative', overflow: 'hidden' },
  scanlines: { position:'absolute', inset:0, pointerEvents:'none', background:'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(57,255,20,0.015) 2px, rgba(57,255,20,0.015) 4px)', zIndex:1 },
  content: { position:'relative', zIndex:2, padding:'2rem 1.5rem', maxWidth:'1240px', margin:'0 auto' },
  headerRow: { display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:'0.5rem' },
  title: { fontFamily:T.fontOrbitron, fontSize:'1.75rem', fontWeight:900, letterSpacing:'0.05em', color:T.green, margin:0, lineHeight:1 },
  subtitle: { fontFamily:T.fontMono, fontSize:'0.8rem', color:T.muted, marginTop:'0.5rem' },
  controls: { display:'flex', alignItems:'center', gap:'0.75rem' },
  refreshBtn: { background:'rgba(57,255,20,0.1)', border:'1px solid rgba(57,255,20,0.5)', color:T.green, padding:'0.4rem 0.75rem', cursor:'pointer', display:'inline-flex', alignItems:'center', gap:'0.4rem', fontSize:'0.625rem', fontFamily:T.fontHud, textTransform:'uppercase', letterSpacing:'0.08em', borderRadius:0 },
  toggle: { display:'flex', border:`1px solid ${T.border}` },
  toggleBtn: (active) => ({
    background: active ? 'rgba(57,255,20,0.15)' : 'transparent',
    border: 'none', borderRight: `1px solid ${T.border}`,
    color: active ? T.green : T.muted,
    padding: '0.4rem 0.75rem', cursor: 'pointer',
    fontSize: '0.625rem', fontFamily: T.fontHud,
    textTransform: 'uppercase', letterSpacing: '0.08em',
  }),
  divider: { height:'1px', background:'linear-gradient(to right, rgba(57,255,20,0.3), rgba(236,72,153,0.3), rgba(34,211,238,0.3))', border:'none', margin:'1.25rem 0' },
}

function SwampApp() {
  const api = useAppApi()
  const swampData = useSwampData(api)
  const { loading, lastRefresh, refresh } = swampData
  const [view, setView] = useState('dashboard')

  return h('div', { style: appStyles.root },
    h('div', { style: appStyles.scanlines }),
    h('div', { style: appStyles.content },
      h('div', { style: appStyles.headerRow },
        h('div', null,
          h('h1', { style: appStyles.title }, 'SWAMP'),
          h('p', { style: appStyles.subtitle }, 'deterministic automation for ai agents'),
        ),
        h('div', { style: appStyles.controls },
          h('div', { style: appStyles.toggle },
            h('button', { style: appStyles.toggleBtn(view === 'dashboard'), onClick: () => setView('dashboard') }, 'Dashboard'),
            h('button', { style: { ...appStyles.toggleBtn(view === 'ecosystem'), borderRight: 'none' }, onClick: () => setView('ecosystem') }, 'Ecosystem ✦'),
          ),
          h('button', { style: appStyles.refreshBtn, onClick: refresh },
            h(RefreshCw, { size: 10 }), lastRefresh ? timeAgo(lastRefresh.toISOString()) : '—'),
        ),
      ),
      h('hr', { style: appStyles.divider }),
      view === 'dashboard'
        ? h(DashboardView, swampData)
        : h('div', null,
          h('div', { style: {
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.4rem 0.75rem', marginBottom: '0.75rem',
            background: 'rgba(217,70,239,0.08)', border: '1px solid rgba(217,70,239,0.25)',
            fontSize: '0.65rem', fontFamily: T.fontHud, color: T.fuchsia,
            textTransform: 'uppercase', letterSpacing: '0.08em',
          }},
            '✦ Experimental',
            h('span', { style: { color: T.muted, textTransform: 'none', letterSpacing: '0.02em' } },
              '— this view is for fun. Feedback & ideas → '),
            h('a', { href: 'https://github.com/webframp/kirocrew-swamp-automation/issues', target: '_blank', style: { color: T.cyan, textDecoration: 'none' } }, 'GitHub Issues'),
          ),
          h(EcosystemLoader, swampData),
        ),
    ),
  )
}

export default SwampApp
