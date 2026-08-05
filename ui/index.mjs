// Swamp Automation — KiroCrew App
// Two views: Dashboard (status board) and Ecosystem (pixel-art swamp world)

const React = window.__kirocrew_modules.react
const { useAppApi } = window.__kirocrew_modules['@kirocrew/app-sdk']
const { Activity, Database, GitBranch, Server, RefreshCw, Play,
  CheckCircle, XCircle, Clock, Zap, Volume2, VolumeX } = window.__kirocrew_modules['lucide-react']

const { useState, useEffect, useCallback, useRef, createElement: h } = React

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
// DASHBOARD VIEW (status board)
// ══════════════════════════════════════════════════════════════════════════════

const ds = {
  scanlines: { position:'absolute', inset:0, pointerEvents:'none',
    background:'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(57,255,20,0.015) 2px, rgba(57,255,20,0.015) 4px)', zIndex:1 },
  content: { position:'relative', zIndex:2, padding:'2rem 1.5rem', maxWidth:'1240px', margin:'0 auto' },
  divider: { height:'1px', background:'linear-gradient(to right, rgba(57,255,20,0.3), rgba(236,72,153,0.3), rgba(34,211,238,0.3))', border:'none', margin:'1.5rem 0' },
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
// ECOSYSTEM VIEW (pixel-art swamp world)
// ══════════════════════════════════════════════════════════════════════════════

const SCALE = 2  // pixel scale multiplier
const CW = 640   // canvas logical width
const CH = 400   // canvas logical height

// Pixel draw helper
function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(x * SCALE, y * SCALE, w * SCALE, h * SCALE)
}

// ── Ecosystem drawing functions ──────────────────────────────────────────────

function drawWater(ctx, tick) {
  // Dark water base
  px(ctx, 0, 0, CW, CH, '#040806')
  // Bioluminescent ripples
  for (let i = 0; i < 12; i++) {
    const rx = (i * 53 + tick * 0.3) % CW
    const ry = 200 + Math.sin(tick * 0.02 + i * 1.7) * 60
    const alpha = 0.03 + Math.sin(tick * 0.015 + i) * 0.02
    ctx.fillStyle = `rgba(57,255,20,${alpha})`
    ctx.fillRect(rx * SCALE, ry * SCALE, (20 + i * 3) * SCALE, 2 * SCALE)
  }
}

function drawMoon(ctx, tick, serveOn) {
  const mx = CW - 80, my = 40
  if (serveOn) {
    // Full moon with green glow
    ctx.fillStyle = 'rgba(57,255,20,0.05)'
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 30*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = 'rgba(217,70,239,0.15)'
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 14*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = '#d946ef'
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 10*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.beginPath(); ctx.arc((mx-2)*SCALE, (my-2)*SCALE, 4*SCALE, 0, Math.PI*2); ctx.fill()
    // Reflection on water
    const ry = 300 + Math.sin(tick * 0.02) * 3
    ctx.fillStyle = 'rgba(57,255,20,0.04)'
    ctx.fillRect((mx-20)*SCALE, ry*SCALE, 40*SCALE, 60*SCALE)
  } else {
    // New moon - just a dim outline
    ctx.strokeStyle = 'rgba(75,85,99,0.4)'
    ctx.lineWidth = SCALE
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 10*SCALE, 0, Math.PI*2); ctx.stroke()
  }
}

function drawBank(ctx, x, y, w, h) {
  // Muddy bank
  px(ctx, x, y, w, h, '#1a1507')
  px(ctx, x, y, w, 2, '#2a2510')
  // Grass tufts
  for (let i = 0; i < w; i += 8) {
    px(ctx, x + i + 2, y - 2, 1, 3, '#1a3a0a')
    px(ctx, x + i + 5, y - 3, 1, 4, '#0f2a06')
  }
}

function drawGator(ctx, x, y, name, status, tick, idx) {
  // Body
  px(ctx, x, y, 20, 5, '#1a3a1a')
  px(ctx, x+1, y+1, 18, 3, '#2a4a2a')
  // Snout
  px(ctx, x+20, y+1, 6, 3, '#1a3a1a')
  px(ctx, x+25, y+2, 2, 1, '#0a0a0a')
  // Tail
  px(ctx, x-5, y+2, 5, 2, '#1a3a1a')
  px(ctx, x-7, y+3, 3, 1, '#1a3a1a')
  // Bumps
  for (let i = 0; i < 4; i++) px(ctx, x+3+i*4, y, 2, 1, '#3a5a3a')
  // Eyes - glow based on status
  const eyeColor = status === 'running' ? T.cyan :
                   status === 'failed' ? '#ef4444' : T.green
  const blink = Math.sin(tick * 0.03 + idx * 2) > 0.92
  if (!blink) {
    px(ctx, x+17, y+1, 2, 2, eyeColor)
    // Eye glow
    ctx.fillStyle = `${eyeColor}40`
    ctx.fillRect((x+16)*SCALE, y*SCALE, 4*SCALE, 4*SCALE)
  }
  // Name label
  ctx.fillStyle = T.muted
  ctx.font = `${5*SCALE}px "JetBrains Mono", monospace`
  ctx.fillText(name.slice(0, 14), (x-2)*SCALE, (y+12)*SCALE)
}


function drawCypressTree(ctx, x, y, name, verified, tick) {
  // Trunk
  px(ctx, x, y, 3, 20, '#3a2a1a')
  px(ctx, x+1, y, 1, 20, '#4b3520')
  // Roots in water
  px(ctx, x-2, y+18, 2, 4, '#2a1a0a')
  px(ctx, x+3, y+19, 2, 3, '#2a1a0a')
  // Canopy
  px(ctx, x-4, y-8, 11, 10, '#0a2a0a')
  px(ctx, x-3, y-6, 9, 7, '#1a3a0a')
  // Spanish moss (verified extensions)
  if (verified) {
    for (let i = 0; i < 3; i++) {
      const my = y - 4 + i * 3 + Math.sin(tick * 0.01 + i) * 0.5
      px(ctx, x - 3 + i * 3, my, 1, 4, 'rgba(57,255,20,0.3)')
    }
  }
  // Label
  ctx.fillStyle = T.dim
  ctx.font = `${4*SCALE}px "JetBrains Mono", monospace`
  ctx.fillText(name.slice(0, 12), (x-6)*SCALE, (y+26)*SCALE)
}

function drawVine(ctx, x1, y1, x2, y2, active, tick) {
  ctx.strokeStyle = active ? T.cyan : 'rgba(34,211,238,0.2)'
  ctx.lineWidth = SCALE
  ctx.beginPath()
  // Curved vine path
  const cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - 20
  ctx.moveTo(x1*SCALE, y1*SCALE)
  ctx.quadraticCurveTo(cx*SCALE, cy*SCALE, x2*SCALE, y2*SCALE)
  ctx.stroke()
  // Pulse particles on active vines
  if (active) {
    const t = (tick * 0.02) % 1
    const px2 = x1 + (x2-x1)*t
    const py = y1 + (y2-y1)*t - Math.sin(t*Math.PI)*20
    ctx.fillStyle = T.pink
    ctx.beginPath(); ctx.arc(px2*SCALE, py*SCALE, 2*SCALE, 0, Math.PI*2); ctx.fill()
  }
}

function drawFireflies(ctx, x, y, count, tick) {
  for (let i = 0; i < Math.min(count, 8); i++) {
    const angle = (tick * 0.008 + i * (Math.PI*2/count)) % (Math.PI*2)
    const dist = 12 + Math.sin(tick*0.01 + i*3) * 5
    const fx = x + Math.cos(angle) * dist
    const fy = y + Math.sin(angle) * dist * 0.5 - 10
    const brightness = 0.4 + Math.sin(tick*0.04 + i*2) * 0.3
    ctx.fillStyle = `rgba(253,224,71,${brightness})`
    ctx.beginPath(); ctx.arc(fx*SCALE, fy*SCALE, (1+brightness)*SCALE, 0, Math.PI*2); ctx.fill()
    // Glow
    ctx.fillStyle = `rgba(253,224,71,${brightness*0.2})`
    ctx.beginPath(); ctx.arc(fx*SCALE, fy*SCALE, 3*SCALE, 0, Math.PI*2); ctx.fill()
  }
}

function drawFrog(ctx, x, y, tick, idx) {
  // Body
  px(ctx, x, y, 6, 4, '#1a4a1a')
  px(ctx, x+1, y+1, 4, 2, '#2a5a2a')
  // Eyes
  px(ctx, x+1, y-1, 2, 2, '#39ff14')
  px(ctx, x+4, y-1, 2, 2, '#39ff14')
  // Legs
  px(ctx, x-1, y+3, 2, 2, '#1a4a1a')
  px(ctx, x+5, y+3, 2, 2, '#1a4a1a')
  // Lily pad
  px(ctx, x-3, y+4, 12, 2, '#0a3a0a')
  px(ctx, x-2, y+5, 10, 1, '#0a2a0a')
}

function drawTurtle(ctx, x, y, status, tick) {
  const c = status === 'succeeded' || status === 'success' ? '#2a5a2a' : status === 'failed' ? '#5a1a1a' : '#2a3a4a'
  // Shell
  px(ctx, x, y, 8, 5, c)
  px(ctx, x+1, y+1, 6, 3, '#3a4a3a')
  // Head
  px(ctx, x+8, y+1, 3, 3, '#1a3a1a')
  // Legs
  px(ctx, x+1, y+5, 2, 2, '#1a3a1a')
  px(ctx, x+5, y+5, 2, 2, '#1a3a1a')
  // Flipped if failed
  if (status === 'failed') {
    px(ctx, x+3, y-1, 2, 1, '#ef4444')
  }
}


// ── Ecosystem React component ────────────────────────────────────────────────

function EcosystemView({ models, workflows, data, runs, extensions, serve }) {
  const canvasRef = useRef(null)
  const tickRef = useRef(0)
  const frameRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    canvas.width = CW * SCALE
    canvas.height = CH * SCALE

    // Position models on banks (distribute across islands)
    const gatorPositions = models.map((m, i) => {
      const row = Math.floor(i / 6)
      const col = i % 6
      return { x: 40 + col * 95, y: 140 + row * 90, ...m }
    })

    // Position extensions as trees along the top
    const treePositions = extensions.slice(0, 8).map((e, i) => ({
      x: 30 + i * 75, y: 70, ...e
    }))

    // Frog positions (represent scheduled things)
    const frogPositions = workflows.slice(0, 4).map((w, i) => ({
      x: 50 + i * 150, y: 340 + Math.sin(i) * 15, ...w
    }))

    function draw() {
      const tick = tickRef.current++
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Water
      drawWater(ctx, tick)

      // Banks for gators
      const bankRows = Math.ceil(models.length / 6)
      for (let r = 0; r < bankRows; r++) {
        drawBank(ctx, 20, 155 + r * 90, CW - 40, 12)
      }

      // Moon (serve status)
      drawMoon(ctx, tick, serve && serve.running)

      // Cypress trees (extensions)
      treePositions.forEach((t, i) => {
        drawCypressTree(ctx, t.x, t.y, t.name, t.name.startsWith('@swamp/'), tick)
      })

      // Vines (workflows connecting models)
      workflows.forEach((w, i) => {
        if (gatorPositions.length >= 2) {
          const from = gatorPositions[i % gatorPositions.length]
          const to = gatorPositions[(i + 1) % gatorPositions.length]
          drawVine(ctx, from.x + 10, from.y, to.x + 10, to.y, w.lastStatus === 'running', tick)
        }
      })

      // Gators (models)
      gatorPositions.forEach((g, i) => {
        drawGator(ctx, g.x, g.y, g.name, g.status, tick, i)
        // Fireflies (data near this model)
        const modelData = data.filter(d => d.model === g.name)
        if (modelData.length > 0) {
          drawFireflies(ctx, g.x + 10, g.y, modelData.length, tick)
        }
      })

      // Frogs (workflows/crons on lily pads)
      frogPositions.forEach((f, i) => {
        drawFrog(ctx, f.x, f.y, tick, i)
      })

      // Turtles (recent runs swimming)
      runs.slice(0, 6).forEach((r, i) => {
        const tx = 80 + (tickRef.current * 0.1 + i * 90) % (CW - 100)
        const ty = 280 + Math.sin(tickRef.current * 0.01 + i * 2) * 10
        drawTurtle(ctx, tx, ty, r.status, tick)
      })

      // Ambient: small fish darts
      for (let i = 0; i < 3; i++) {
        const fx = (tick * 0.5 + i * 200) % CW
        const fy = 250 + Math.sin(tick * 0.03 + i * 4) * 30
        px(ctx, fx, fy, 3, 1, 'rgba(34,211,238,0.3)')
        px(ctx, fx + 3, fy, 1, 1, 'rgba(34,211,238,0.2)')
      }

      frameRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [models, workflows, data, runs, extensions, serve])

  return h('div', { style: { position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' } },
    h('canvas', {
      ref: canvasRef,
      style: {
        width: `${CW * SCALE}px`,
        maxWidth: '100%',
        height: 'auto',
        imageRendering: 'pixelated',
        cursor: 'crosshair',
      }
    }),
  )
}


// ══════════════════════════════════════════════════════════════════════════════
// MAIN APP — header, view toggle, content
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
  toggle: { display:'flex', border:`1px solid ${T.border}`, overflow:'hidden' },
  toggleBtn: (active) => ({
    background: active ? 'rgba(57,255,20,0.15)' : 'transparent',
    border: 'none',
    borderRight: `1px solid ${T.border}`,
    color: active ? T.green : T.muted,
    padding: '0.4rem 0.75rem',
    cursor: 'pointer',
    fontSize: '0.625rem',
    fontFamily: T.fontHud,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  }),
  divider: { height:'1px', background:'linear-gradient(to right, rgba(57,255,20,0.3), rgba(236,72,153,0.3), rgba(34,211,238,0.3))', border:'none', margin:'1.25rem 0' },
}

function SwampApp() {
  const api = useAppApi()
  const { models, workflows, data, runs, extensions, serve, loading, lastRefresh, refresh } = useSwampData(api)
  const [view, setView] = useState('dashboard')

  return h('div', { style: appStyles.root },
    h('div', { style: appStyles.scanlines }),
    h('div', { style: appStyles.content },

      // Header
      h('div', { style: appStyles.headerRow },
        h('div', null,
          h('h1', { style: appStyles.title }, 'SWAMP'),
          h('p', { style: appStyles.subtitle }, 'deterministic automation for ai agents'),
        ),
        h('div', { style: appStyles.controls },
          // View toggle
          h('div', { style: appStyles.toggle },
            h('button', { style: appStyles.toggleBtn(view === 'dashboard'), onClick: () => setView('dashboard') }, 'Dashboard'),
            h('button', { style: { ...appStyles.toggleBtn(view === 'ecosystem'), borderRight: 'none' }, onClick: () => setView('ecosystem') }, 'Ecosystem'),
          ),
          // Refresh
          h('button', { style: appStyles.refreshBtn, onClick: refresh },
            h(RefreshCw, { size: 10 }), lastRefresh ? timeAgo(lastRefresh.toISOString()) : '—'),
        ),
      ),

      // Divider
      h('hr', { style: appStyles.divider }),

      // View content
      view === 'dashboard'
        ? h(DashboardView, { models, workflows, data, runs, extensions, serve })
        : h(EcosystemView, { models, workflows, data, runs, extensions, serve }),
    ),
  )
}

export default SwampApp
