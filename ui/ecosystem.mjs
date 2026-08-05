// ══════════════════════════════════════════════════════════════════════════════
// ECOSYSTEM VIEW — pixel-art swamp world (v2: organic layout, interpretable)
// ══════════════════════════════════════════════════════════════════════════════

const React = window.__kirocrew_modules.react
const { useState, useEffect, useRef, useCallback, createElement: h } = React

const T = window.__swampTheme // injected by parent

const SCALE = 2
const CW = 700
const CH = 480

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(x * SCALE, y * SCALE, w * SCALE, h * SCALE)
}

// ── Seeded pseudo-random for deterministic layout ────────────────────────────
function seeded(seed) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 4294967296 }
}

function hashStr(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0
  return Math.abs(h)
}


// ── Island generation ────────────────────────────────────────────────────────

function generateIslands(models) {
  // Group models by type prefix (e.g. @webframp/aws/* → one island)
  const groups = {}
  models.forEach(m => {
    const parts = (m.type || 'unknown').split('/')
    const key = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : parts[0]
    if (!groups[key]) groups[key] = []
    groups[key].push(m)
  })

  const islands = []
  const groupKeys = Object.keys(groups)
  const count = Math.max(groupKeys.length, 1)

  // Distribute islands in an organic pattern across the canvas
  // Use golden angle for even distribution
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const centerX = CW / 2, centerY = CH / 2 + 20

  groupKeys.forEach((key, i) => {
    const angle = i * goldenAngle
    const radius = 80 + (i % 3) * 60 + (hashStr(key) % 40)
    const ix = centerX + Math.cos(angle) * radius * 0.9
    const iy = centerY + Math.sin(angle) * radius * 0.55
    const rng = seeded(hashStr(key))

    // Island shape — irregular blob
    const islandW = 60 + groups[key].length * 18 + rng() * 30
    const islandH = 20 + rng() * 12

    // Position gators on this island
    const gators = groups[key].map((m, gi) => {
      const gx = ix - islandW/2 + 15 + gi * (islandW / (groups[key].length + 1))
      const gy = iy - 8 + (rng() - 0.5) * 6
      return { ...m, x: gx, y: gy, island: i }
    })

    islands.push({ key, x: ix, y: iy, w: islandW, h: islandH, gators, rng })
  })

  return islands
}


// ── Drawing functions ────────────────────────────────────────────────────────

function drawWater(ctx, tick) {
  // Deep water base with depth variation
  px(ctx, 0, 0, CW, CH, '#030907')

  // Depth layers — lighter shallows near islands drawn later
  // Bioluminescent algae patches
  for (let i = 0; i < 20; i++) {
    const rx = (i * 37 + tick * 0.15) % CW
    const ry = 50 + (i * 23) % (CH - 100)
    const w = 8 + (i * 7) % 20
    const alpha = 0.015 + Math.sin(tick * 0.01 + i * 0.7) * 0.01
    ctx.fillStyle = `rgba(57,255,20,${alpha})`
    ctx.fillRect(rx * SCALE, ry * SCALE, w * SCALE, 1 * SCALE)
  }

  // Subtle current lines
  for (let i = 0; i < 5; i++) {
    const cy = 100 + i * 80
    const offset = (tick * 0.2 + i * 40) % CW
    ctx.strokeStyle = 'rgba(57,255,20,0.02)'
    ctx.lineWidth = SCALE
    ctx.beginPath()
    ctx.moveTo(0, cy * SCALE)
    for (let x = 0; x < CW; x += 20) {
      ctx.lineTo(x * SCALE, (cy + Math.sin((x + offset) * 0.02) * 3) * SCALE)
    }
    ctx.stroke()
  }
}

function drawIsland(ctx, island, tick) {
  const { x, y, w, h, rng } = island
  const hw = w / 2

  // Shallow water glow around island
  ctx.fillStyle = 'rgba(57,255,20,0.015)'
  ctx.beginPath()
  ctx.ellipse(x * SCALE, (y + 5) * SCALE, (hw + 15) * SCALE, (h + 10) * SCALE, 0, 0, Math.PI * 2)
  ctx.fill()

  // Mud/earth — irregular shape using ellipse approximation
  ctx.fillStyle = '#1a1507'
  ctx.beginPath()
  ctx.ellipse(x * SCALE, y * SCALE, hw * SCALE, h * SCALE, 0, 0, Math.PI * 2)
  ctx.fill()

  // Topsoil edge
  ctx.fillStyle = '#2a2510'
  ctx.beginPath()
  ctx.ellipse(x * SCALE, (y - 2) * SCALE, (hw - 2) * SCALE, (h - 3) * SCALE, 0, 0, Math.PI)
  ctx.fill()

  // Grass tufts along edge
  const seed = seeded(hashStr(island.key) + 99)
  for (let i = 0; i < Math.floor(w / 6); i++) {
    const gx = x - hw + 5 + i * 6 + seed() * 4
    const gy = y - h + 2 + seed() * 4
    px(ctx, gx, gy, 1, 2 + seed() * 2, `rgba(57,255,20,${0.15 + seed() * 0.15})`)
  }

  // Reeds at water edge (foreground depth)
  for (let i = 0; i < 3; i++) {
    const rx = x - hw + 8 + i * (w / 4) + seed() * 10
    const ry = y + h - 3
    const rh = 8 + seed() * 6
    px(ctx, rx, ry - rh, 1, rh, '#0a2a06')
    if (seed() > 0.5) px(ctx, rx + 1, ry - rh + 2, 1, rh - 3, '#0a2a06')
  }
}

function drawMoon(ctx, tick, serveOn) {
  const mx = CW - 60, my = 35
  if (serveOn) {
    ctx.fillStyle = 'rgba(57,255,20,0.03)'
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 35*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = 'rgba(217,70,239,0.12)'
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 14*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = '#c026d3'
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 9*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.25)'
    ctx.beginPath(); ctx.arc((mx-2)*SCALE, (my-3)*SCALE, 3*SCALE, 0, Math.PI*2); ctx.fill()
    // Reflection column on water
    for (let i = 0; i < 8; i++) {
      const ry = 80 + i * 45 + Math.sin(tick * 0.015 + i) * 3
      const rw = 3 + Math.sin(tick * 0.02 + i * 0.5) * 2
      ctx.fillStyle = `rgba(192,38,211,${0.02 - i * 0.002})`
      ctx.fillRect((mx - rw) * SCALE, ry * SCALE, rw * 2 * SCALE, 2 * SCALE)
    }
  } else {
    ctx.strokeStyle = 'rgba(75,85,99,0.3)'
    ctx.lineWidth = SCALE
    ctx.beginPath(); ctx.arc(mx*SCALE, my*SCALE, 9*SCALE, 0, Math.PI*2); ctx.stroke()
  }
}


function drawGator(ctx, g, tick, idx) {
  const { x, y, name, status } = g
  // Body
  px(ctx, x, y, 18, 4, '#1a3a1a')
  px(ctx, x + 1, y + 1, 16, 2, '#2a4a2a')
  // Snout
  px(ctx, x + 18, y + 1, 5, 2, '#1a3a1a')
  px(ctx, x + 22, y + 1, 2, 1, '#0a0a0a')
  // Tail curves
  px(ctx, x - 4, y + 1, 4, 2, '#1a3a1a')
  px(ctx, x - 6, y + 2, 3, 1, '#1a3a1a')
  px(ctx, x - 8, y + 3, 2, 1, '#1a3a1a')
  // Scutes
  for (let i = 0; i < 3; i++) px(ctx, x + 4 + i * 4, y, 2, 1, '#3a5a3a')
  // Eyes
  const eyeColor = status === 'running' ? T.cyan : status === 'failed' ? '#ef4444' : T.green
  const blink = Math.sin(tick * 0.025 + idx * 2.3) > 0.93
  if (!blink) {
    px(ctx, x + 16, y, 2, 2, eyeColor)
    ctx.fillStyle = `${eyeColor}30`
    ctx.fillRect((x + 15) * SCALE, (y - 1) * SCALE, 4 * SCALE, 4 * SCALE)
  }
}

function drawCypressTree(ctx, x, y, tick, seed) {
  const rng = seeded(seed)
  // Trunk
  px(ctx, x, y - 16, 2, 16, '#3a2a1a')
  // Roots
  px(ctx, x - 2, y - 2, 2, 3, '#2a1a0a')
  px(ctx, x + 2, y - 1, 2, 2, '#2a1a0a')
  // Canopy
  px(ctx, x - 4, y - 24, 10, 9, '#0a2a0a')
  px(ctx, x - 3, y - 22, 8, 6, '#1a3a0a')
  // Moss
  for (let i = 0; i < 2; i++) {
    const my = y - 20 + i * 4 + Math.sin(tick * 0.008 + i + seed) * 0.5
    px(ctx, x - 3 + i * 4, my, 1, 3, 'rgba(57,255,20,0.25)')
  }
}

function drawVine(ctx, fromG, toG, active, tick, vineIdx) {
  const x1 = fromG.x + 10, y1 = fromG.y - 3
  const x2 = toG.x + 10, y2 = toG.y - 3

  // Control point — arc above the straight line
  const mx = (x1 + x2) / 2
  const my = Math.min(y1, y2) - 25 - Math.abs(x2 - x1) * 0.08

  ctx.strokeStyle = active ? 'rgba(34,211,238,0.5)' : 'rgba(34,211,238,0.12)'
  ctx.lineWidth = active ? SCALE * 1.5 : SCALE
  ctx.setLineDash(active ? [] : [3 * SCALE, 4 * SCALE])
  ctx.beginPath()
  ctx.moveTo(x1 * SCALE, y1 * SCALE)
  ctx.quadraticCurveTo(mx * SCALE, my * SCALE, x2 * SCALE, y2 * SCALE)
  ctx.stroke()
  ctx.setLineDash([])

  // Direction arrow at midpoint
  const t = 0.55
  const ax = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ay = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2
  const angle = Math.atan2(y2 - y1, x2 - x1)
  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.25)'
  ctx.beginPath()
  ctx.moveTo((ax + Math.cos(angle) * 3) * SCALE, (ay + Math.sin(angle) * 3) * SCALE)
  ctx.lineTo((ax + Math.cos(angle + 2.5) * 3) * SCALE, (ay + Math.sin(angle + 2.5) * 3) * SCALE)
  ctx.lineTo((ax + Math.cos(angle - 2.5) * 3) * SCALE, (ay + Math.sin(angle - 2.5) * 3) * SCALE)
  ctx.fill()

  // Pulse particles on active
  if (active) {
    for (let p = 0; p < 2; p++) {
      const pt = ((tick * 0.015 + p * 0.5 + vineIdx * 0.3) % 1)
      const ppx = (1-pt)*(1-pt)*x1 + 2*(1-pt)*pt*mx + pt*pt*x2
      const ppy = (1-pt)*(1-pt)*y1 + 2*(1-pt)*pt*my + pt*pt*y2
      ctx.fillStyle = T.pink
      ctx.beginPath(); ctx.arc(ppx*SCALE, ppy*SCALE, 2*SCALE, 0, Math.PI*2); ctx.fill()
      ctx.fillStyle = `${T.pink}40`
      ctx.beginPath(); ctx.arc(ppx*SCALE, ppy*SCALE, 4*SCALE, 0, Math.PI*2); ctx.fill()
    }
  }
}


function drawTurtleOnVine(ctx, fromG, toG, progress, status, tick) {
  // Turtle travels along the vine curve
  const x1 = fromG.x + 10, y1 = fromG.y - 3
  const x2 = toG.x + 10, y2 = toG.y - 3
  const mx = (x1 + x2) / 2
  const my = Math.min(y1, y2) - 25 - Math.abs(x2 - x1) * 0.08

  const t = progress
  const tx = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ty = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2

  const c = status === 'succeeded' || status === 'success' ? '#2a5a2a'
    : status === 'failed' ? '#5a2a1a' : '#2a4a4a'

  // Shell
  px(ctx, tx - 4, ty - 2, 8, 5, c)
  px(ctx, tx - 3, ty - 1, 6, 3, '#3a5a3a')
  // Head (faces direction of travel)
  const dir = x2 > x1 ? 1 : -1
  px(ctx, tx + dir * 4, ty, 3, 2, '#1a3a1a')
  // Legs paddling
  const legOff = Math.sin(tick * 0.08) * 1
  px(ctx, tx - 3, ty + 3 + legOff, 2, 2, '#1a3a1a')
  px(ctx, tx + 2, ty + 3 - legOff, 2, 2, '#1a3a1a')
  // Wake ripple behind
  ctx.fillStyle = 'rgba(34,211,238,0.08)'
  ctx.fillRect((tx - dir * 6) * SCALE, (ty + 2) * SCALE, 4 * SCALE, 1 * SCALE)
  // Failed = red X on shell
  if (status === 'failed') {
    px(ctx, tx - 1, ty - 1, 1, 3, '#ef4444')
    px(ctx, tx - 2, ty, 3, 1, '#ef4444')
  }
}

function drawFireflies(ctx, x, y, count, tick, seed) {
  const n = Math.min(count, 6)
  for (let i = 0; i < n; i++) {
    const angle = (tick * 0.006 + i * (Math.PI * 2 / n) + seed * 0.1) % (Math.PI * 2)
    const dist = 10 + Math.sin(tick * 0.008 + i * 3 + seed) * 4
    const fx = x + Math.cos(angle) * dist
    const fy = y + Math.sin(angle) * dist * 0.4 - 12
    const brightness = 0.35 + Math.sin(tick * 0.035 + i * 2.1 + seed) * 0.3
    ctx.fillStyle = `rgba(253,224,71,${brightness})`
    ctx.beginPath(); ctx.arc(fx * SCALE, fy * SCALE, (1 + brightness) * SCALE, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = `rgba(253,224,71,${brightness * 0.15})`
    ctx.beginPath(); ctx.arc(fx * SCALE, fy * SCALE, 3 * SCALE, 0, Math.PI * 2); ctx.fill()
  }
}

function drawFrog(ctx, x, y, tick, idx) {
  // Lily pad
  ctx.fillStyle = '#0a3a0a'
  ctx.beginPath(); ctx.ellipse(x * SCALE, (y + 4) * SCALE, 7 * SCALE, 3 * SCALE, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#072a07'
  ctx.beginPath(); ctx.ellipse(x * SCALE, (y + 5) * SCALE, 6 * SCALE, 2 * SCALE, 0, 0, Math.PI * 2); ctx.fill()
  // Body
  px(ctx, x - 3, y - 1, 6, 4, '#1a5a1a')
  px(ctx, x - 2, y, 4, 2, '#2a6a2a')
  // Eyes (bulging)
  px(ctx, x - 2, y - 3, 2, 2, '#39ff14')
  px(ctx, x + 1, y - 3, 2, 2, '#39ff14')
  // Croak animation — throat puff
  if (Math.sin(tick * 0.02 + idx * 3) > 0.85) {
    px(ctx, x - 1, y + 2, 3, 2, '#2a7a2a')
  }
}

function drawFog(ctx, tick) {
  // Distant fog layers
  for (let i = 0; i < 4; i++) {
    const fy = 10 + i * 15
    const offset = (tick * 0.05 + i * 100) % (CW + 200) - 100
    ctx.fillStyle = `rgba(57,255,20,${0.008 - i * 0.001})`
    ctx.fillRect(offset * SCALE, fy * SCALE, 200 * SCALE, 8 * SCALE)
  }
}


function drawLegend(ctx) {
  const ly = CH - 22
  const items = [
    ['#1a3a1a', 'gator = model'],
    [T.cyan, 'vine = workflow'],
    [T.yellow, 'firefly = data'],
    ['#1a5a1a', 'frog = scheduled'],
    ['#2a5a2a', 'turtle = run'],
    ['#c026d3', 'moon = serve'],
  ]
  // Background strip
  ctx.fillStyle = 'rgba(0,0,0,0.7)'
  ctx.fillRect(0, ly * SCALE, CW * SCALE, 22 * SCALE)
  ctx.fillStyle = 'rgba(57,255,20,0.1)'
  ctx.fillRect(0, ly * SCALE, CW * SCALE, 1 * SCALE)

  items.forEach((item, i) => {
    const ix = 12 + i * 112
    // Dot
    ctx.fillStyle = item[0]
    ctx.fillRect((ix) * SCALE, (ly + 8) * SCALE, 5 * SCALE, 5 * SCALE)
    // Label
    ctx.fillStyle = T.muted
    ctx.font = `${5 * SCALE}px "JetBrains Mono", monospace`
    ctx.fillText(item[1], (ix + 8) * SCALE, (ly + 13) * SCALE)
  })
}

// ── Tooltip hit detection ────────────────────────────────────────────────────

function findEntityAt(mx, my, allGators, frogPositions) {
  // Check gators
  for (const g of allGators) {
    if (mx >= g.x - 2 && mx <= g.x + 24 && my >= g.y - 4 && my <= g.y + 8) {
      return { type: 'model', name: g.name, detail: g.type || '', status: g.status }
    }
  }
  // Check frogs
  for (const f of frogPositions) {
    if (mx >= f.x - 8 && mx <= f.x + 8 && my >= f.y - 6 && my <= f.y + 8) {
      return { type: 'workflow', name: f.name, detail: f.jobs ? `${f.jobs} jobs` : '' }
    }
  }
  return null
}

function drawTooltip(ctx, tooltip, mx, my) {
  if (!tooltip) return
  const text = `${tooltip.name}${tooltip.detail ? ' — ' + tooltip.detail : ''}`
  ctx.font = `${6 * SCALE}px "JetBrains Mono", monospace`
  const tw = ctx.measureText(text).width + 12 * SCALE
  const tx = Math.min(mx * SCALE, (CW - 10) * SCALE - tw)
  const ty = my * SCALE - 18 * SCALE

  // Background
  ctx.fillStyle = 'rgba(0,0,0,0.9)'
  ctx.fillRect(tx - 4 * SCALE, ty - 8 * SCALE, tw + 8 * SCALE, 14 * SCALE)
  ctx.strokeStyle = T.green
  ctx.lineWidth = SCALE * 0.5
  ctx.strokeRect(tx - 4 * SCALE, ty - 8 * SCALE, tw + 8 * SCALE, 14 * SCALE)
  // Text
  ctx.fillStyle = T.label
  ctx.fillText(text, tx, ty)
}


// ── Main Ecosystem component ─────────────────────────────────────────────────

export function EcosystemView({ models, workflows, data, runs, extensions, serve }) {
  const canvasRef = useRef(null)
  const tickRef = useRef(0)
  const frameRef = useRef(null)
  const mouseRef = useRef({ x: 0, y: 0 })
  const [tooltip, setTooltip] = useState(null)

  // Pre-compute layout (stable across frames)
  const layoutRef = useRef(null)
  if (!layoutRef.current || layoutRef.current._key !== models.length + workflows.length) {
    const islands = generateIslands(models)
    const allGators = islands.flatMap(isl => isl.gators)

    // Frog positions — scattered on lily pads in water areas
    const frogPositions = workflows.slice(0, 6).map((w, i) => {
      const rng = seeded(hashStr(w.name || `wf${i}`))
      return {
        ...w,
        x: 60 + rng() * (CW - 120),
        y: 360 + rng() * 60 + Math.sin(i * 1.5) * 20,
      }
    })

    // Vine connections — connect workflows to their related models
    // Since we don't have actual workflow→model mapping from the API,
    // distribute vines across gators deterministically
    const vineConnections = workflows.map((w, i) => {
      if (allGators.length < 2) return null
      const rng = seeded(hashStr(w.name || `v${i}`))
      const fromIdx = Math.floor(rng() * allGators.length)
      let toIdx = Math.floor(rng() * allGators.length)
      if (toIdx === fromIdx) toIdx = (toIdx + 1) % allGators.length
      return { from: allGators[fromIdx], to: allGators[toIdx], workflow: w }
    }).filter(Boolean)

    layoutRef.current = { islands, allGators, frogPositions, vineConnections, _key: models.length + workflows.length }
  }

  const { islands, allGators, frogPositions, vineConnections } = layoutRef.current

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    canvas.width = CW * SCALE
    canvas.height = CH * SCALE

    function draw() {
      const tick = tickRef.current++
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Layer 1: Water
      drawWater(ctx, tick)

      // Layer 2: Fog (background)
      drawFog(ctx, tick)

      // Layer 3: Moon
      drawMoon(ctx, tick, serve && serve.running)

      // Layer 4: Islands
      islands.forEach(isl => drawIsland(ctx, isl, tick))

      // Layer 5: Cypress trees (one per island, representing the extension type)
      islands.forEach((isl, i) => {
        drawCypressTree(ctx, isl.x + isl.w / 2 - 10, isl.y - 5, tick, hashStr(isl.key))
      })

      // Layer 6: Vines (workflows between gators)
      vineConnections.forEach((vc, i) => {
        const active = vc.workflow.lastStatus === 'running'
        drawVine(ctx, vc.from, vc.to, active, tick, i)
      })

      // Layer 7: Turtles on vine paths (runs)
      runs.slice(0, 8).forEach((r, i) => {
        if (vineConnections.length === 0) return
        const vc = vineConnections[i % vineConnections.length]
        const progress = ((tick * 0.003 + i * 0.15) % 1)
        drawTurtleOnVine(ctx, vc.from, vc.to, progress, r.status, tick)
      })

      // Layer 8: Gators on islands
      allGators.forEach((g, i) => {
        drawGator(ctx, g, tick, i)
        // Fireflies near gators with data
        const modelData = data.filter(d => d.model === g.name)
        if (modelData.length > 0) {
          drawFireflies(ctx, g.x + 10, g.y, modelData.length, tick, hashStr(g.name))
        }
      })

      // Layer 9: Frogs on lily pads
      frogPositions.forEach((f, i) => drawFrog(ctx, f.x, f.y, tick, i))

      // Layer 10: Legend
      drawLegend(ctx)

      // Layer 11: Tooltip
      const m = mouseRef.current
      const entity = findEntityAt(m.x, m.y, allGators, frogPositions)
      if (entity) {
        drawTooltip(ctx, entity, m.x, m.y)
      }

      frameRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [models, workflows, data, runs, extensions, serve, islands, allGators, frogPositions, vineConnections])

  const handleMouseMove = useCallback((e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const scaleX = CW / (rect.width)
    const scaleY = CH / (rect.height)
    mouseRef.current = {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }, [])

  return h('div', { style: { position: 'relative', width: '100%' } },
    h('canvas', {
      ref: canvasRef,
      onMouseMove: handleMouseMove,
      style: {
        width: '100%',
        maxWidth: `${CW * SCALE}px`,
        height: 'auto',
        imageRendering: 'pixelated',
        cursor: 'crosshair',
        display: 'block',
        margin: '0 auto',
      }
    }),
  )
}
