// ══════════════════════════════════════════════════════════════════════════════
// ECOSYSTEM VIEW v4 — playful topology
//
// Gators = models, vines = workflows, fireflies = data, turtles = runs,
// frogs = scheduled workflows. But laid out as a readable topology with
// clear labels, directional flow, and zoom/pan interaction.
// ══════════════════════════════════════════════════════════════════════════════

const React = window.__kirocrew_modules.react
const { useState, useEffect, useRef, useCallback, createElement: h } = React

const T = window.__swampTheme

// World dimensions (virtual — zoom/pan navigates within this)
const WORLD_W = 1400
const WORLD_H = 900

function px(ctx, x, y, w, ht, color) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, ht)
}

function hashStr(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0
  return Math.abs(h)
}


// ── Layout ───────────────────────────────────────────────────────────────────

function computeLayout(models, workflows, data) {
  const cx = WORLD_W / 2, cy = WORLD_H / 2
  const radius = Math.min(300, 100 + models.length * 12)

  const nodes = models.map((m, i) => {
    const angle = (i / Math.max(models.length, 1)) * Math.PI * 2 - Math.PI / 2
    const r = radius + (hashStr(m.name) % 40) - 20
    const jx = (hashStr(m.name + 'jx') % 30) - 15
    const jy = (hashStr(m.name + 'jy') % 20) - 10
    return {
      ...m, idx: i,
      x: cx + Math.cos(angle) * r + jx,
      y: cy + Math.sin(angle) * r * 0.65 + jy,
      dataCount: data.filter(d => d.model === m.name).length,
    }
  })

  const edges = workflows.map((w, i) => {
    if (nodes.length < 2) return null
    const fi = hashStr(w.name || `w${i}`) % nodes.length
    let ti = hashStr((w.name || '') + 'to') % nodes.length
    if (ti === fi) ti = (ti + 1) % nodes.length
    return { from: nodes[fi], to: nodes[ti], workflow: w, idx: i }
  }).filter(Boolean)

  return { nodes, edges }
}

// ── Drawing ──────────────────────────────────────────────────────────────────

function drawWater(ctx, tick, vw, vh) {
  ctx.fillStyle = '#020805'
  ctx.fillRect(0, 0, vw, vh)
  // Bioluminescent patches
  for (let i = 0; i < 15; i++) {
    const bx = ((i * 97 + tick * 0.12) % WORLD_W)
    const by = 60 + (i * 71) % (WORLD_H - 120)
    const bw = 40 + (i * 17) % 60
    const alpha = 0.012 + Math.sin(tick * 0.004 + i * 0.8) * 0.006
    ctx.fillStyle = `rgba(57,255,20,${alpha})`
    ctx.fillRect(bx, by, bw, 2)
  }
  // Fog drifting
  for (let i = 0; i < 4; i++) {
    const fx = ((tick * 0.04 + i * 350) % (WORLD_W + 300)) - 150
    const fy = 15 + i * 20
    ctx.fillStyle = `rgba(57,255,20,${0.015 - i * 0.003})`
    ctx.fillRect(fx, fy, 200 + i * 50, 10 + i * 5)
  }
}


function drawGator(ctx, node, tick, hovered) {
  const { x, y, name, type, status, dataCount, idx } = node
  const S = 2 // sprite scale within world coords

  // Mud bank under gator
  ctx.fillStyle = '#1a1507'
  ctx.beginPath()
  ctx.ellipse(x, y + 12, 36, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2a2510'
  ctx.beginPath()
  ctx.ellipse(x, y + 10, 32, 5, 0, 0, Math.PI)
  ctx.fill()
  // Grass
  for (let i = 0; i < 5; i++) {
    const gx = x - 28 + i * 12 + (hashStr(name + i) % 6)
    ctx.fillStyle = `rgba(57,255,20,${0.12 + (hashStr(name+i+'g') % 10) * 0.01})`
    ctx.fillRect(gx, y + 4 - (hashStr(name+i+'h') % 5), S, 3 + hashStr(name+i+'l') % 4)
  }

  // Gator body
  const bx = x - 20, by = y - 4
  px(ctx, bx, by, 36, 8, '#1a3a1a')
  px(ctx, bx + 2, by + 2, 32, 4, '#2a4a2a')
  // Snout
  px(ctx, bx + 36, by + 2, 10, 4, '#1a3a1a')
  px(ctx, bx + 44, by + 3, 4, 2, '#0a0a0a')
  // Tail
  px(ctx, bx - 8, by + 2, 8, 4, '#1a3a1a')
  px(ctx, bx - 14, by + 4, 7, 2, '#1a3a1a')
  px(ctx, bx - 18, by + 5, 5, 2, '#1a3a1a')
  // Scutes
  for (let i = 0; i < 5; i++) px(ctx, bx + 6 + i * 6, by, 3, 2, '#3a5a3a')
  // Eyes
  const eyeColor = status === 'running' ? T.cyan : status === 'failed' ? '#ef4444' : T.green
  const blink = Math.sin(tick * 0.018 + idx * 2.1) > 0.94
  if (!blink) {
    px(ctx, bx + 30, by, 3, 3, eyeColor)
    ctx.fillStyle = `${eyeColor}30`
    ctx.fillRect(bx + 28, by - 2, 7, 7)
  }

  // Hover highlight
  if (hovered) {
    ctx.strokeStyle = T.green
    ctx.lineWidth = 1.5
    ctx.strokeRect(x - 38, y - 12, 76, 30)
  }

  // ── Label (always visible, readable) ───────────────────────────────────
  ctx.fillStyle = hovered ? T.green : T.label
  ctx.font = 'bold 11px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(name.length > 18 ? name.slice(0, 17) + '…' : name, x, y - 14)

  // Type in smaller muted text
  if (type) {
    ctx.fillStyle = T.dim
    ctx.font = '9px "JetBrains Mono", monospace'
    ctx.fillText(type.split('/').slice(-1)[0].slice(0, 20), x, y + 24)
  }
  ctx.textAlign = 'left'

  // ── Data: fireflies orbiting ───────────────────────────────────────────
  if (dataCount > 0) {
    const n = Math.min(dataCount, 8)
    for (let i = 0; i < n; i++) {
      const a = (tick * 0.004 + i * (Math.PI * 2 / n) + idx * 0.5) % (Math.PI * 2)
      const dist = 30 + Math.sin(tick * 0.006 + i * 2.5) * 6
      const fx = x + Math.cos(a) * dist
      const fy = y + Math.sin(a) * dist * 0.4 + 10
      const br = 0.3 + Math.sin(tick * 0.025 + i * 1.8 + idx) * 0.25
      ctx.fillStyle = `rgba(253,224,71,${br})`
      ctx.beginPath(); ctx.arc(fx, fy, 2 + br, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = `rgba(253,224,71,${br * 0.15})`
      ctx.beginPath(); ctx.arc(fx, fy, 5, 0, Math.PI * 2); ctx.fill()
    }
    // Count badge
    ctx.fillStyle = `rgba(253,224,71,0.8)`
    ctx.font = '9px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillText(`${dataCount}`, x + 34, y + 18)
    ctx.textAlign = 'left'
  }
}


function drawVine(ctx, edge, tick) {
  const { from, to, workflow, idx } = edge
  const x1 = from.x, y1 = from.y
  const x2 = to.x, y2 = to.y
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 - 30 - Math.abs(x2 - x1) * 0.04
  const active = workflow.lastStatus === 'running'

  // Vine line
  ctx.strokeStyle = active ? 'rgba(34,211,238,0.6)' : 'rgba(34,211,238,0.18)'
  ctx.lineWidth = active ? 2.5 : 1.5
  ctx.setLineDash(active ? [] : [6, 4])
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.quadraticCurveTo(mx, my, x2, y2)
  ctx.stroke()
  ctx.setLineDash([])

  // Arrow
  const t = 0.6
  const ax = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ay = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2
  const bx = (1-(t+.02))*(1-(t+.02))*x1 + 2*(1-(t+.02))*(t+.02)*mx + (t+.02)*(t+.02)*x2
  const by = (1-(t+.02))*(1-(t+.02))*y1 + 2*(1-(t+.02))*(t+.02)*my + (t+.02)*(t+.02)*y2
  const angle = Math.atan2(by - ay, bx - ax)
  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.35)'
  ctx.beginPath()
  ctx.moveTo(ax + Math.cos(angle) * 6, ay + Math.sin(angle) * 6)
  ctx.lineTo(ax + Math.cos(angle + 2.5) * 6, ay + Math.sin(angle + 2.5) * 6)
  ctx.lineTo(ax + Math.cos(angle - 2.5) * 6, ay + Math.sin(angle - 2.5) * 6)
  ctx.closePath(); ctx.fill()

  // Slow flow particle
  if (active) {
    const pt = ((tick * 0.002 + idx * 0.3) % 1)
    const ppx = (1-pt)*(1-pt)*x1 + 2*(1-pt)*pt*mx + pt*pt*x2
    const ppy = (1-pt)*(1-pt)*y1 + 2*(1-pt)*pt*my + pt*pt*y2
    ctx.fillStyle = T.pink
    ctx.beginPath(); ctx.arc(ppx, ppy, 3.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = `${T.pink}25`
    ctx.beginPath(); ctx.arc(ppx, ppy, 8, 0, Math.PI * 2); ctx.fill()
  }

  // Workflow label
  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.45)'
  ctx.font = '9px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  const wLabel = (workflow.name || '').split('/').pop().slice(0, 20)
  ctx.fillText(wLabel, mx, my - 6)
  ctx.textAlign = 'left'
}

function drawTurtle(ctx, edge, progress, run, tick) {
  const { from, to } = edge
  const x1 = from.x, y1 = from.y, x2 = to.x, y2 = to.y
  const mx = (x1+x2)/2, my = (y1+y2)/2 - 30 - Math.abs(x2-x1)*0.04
  const t = progress
  const tx = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ty = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2

  const failed = run.status === 'failed'
  const done = run.status === 'succeeded' || run.status === 'success'
  const c = failed ? '#5a2a1a' : done ? '#2a5a2a' : '#2a4a4a'

  // Shell
  px(ctx, tx - 6, ty - 3, 12, 8, c)
  px(ctx, tx - 4, ty - 1, 8, 4, '#3a5a3a')
  // Head
  const dir = x2 > x1 ? 1 : -1
  px(ctx, tx + dir * 6, ty, 4, 3, '#1a3a1a')
  // Legs (slow paddle)
  const lo = Math.sin(tick * 0.03) * 1.5
  px(ctx, tx - 5, ty + 5 + lo, 3, 3, '#1a3a1a')
  px(ctx, tx + 3, ty + 5 - lo, 3, 3, '#1a3a1a')
  // Failed mark
  if (failed) {
    px(ctx, tx - 1, ty - 2, 2, 5, '#ef4444')
    px(ctx, tx - 2, ty, 5, 2, '#ef4444')
  }
  // Wake
  ctx.fillStyle = 'rgba(34,211,238,0.06)'
  ctx.fillRect(tx - dir * 8, ty + 3, 6, 2)
}

function drawFrog(ctx, x, y, name, tick, idx) {
  // Lily pad
  ctx.fillStyle = '#0a3a0a'
  ctx.beginPath(); ctx.ellipse(x, y + 6, 12, 5, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#072a07'
  ctx.beginPath(); ctx.ellipse(x, y + 7, 10, 3, 0, 0, Math.PI * 2); ctx.fill()
  // Body
  px(ctx, x - 5, y - 2, 10, 7, '#1a5a1a')
  px(ctx, x - 3, y, 6, 4, '#2a6a2a')
  // Eyes
  px(ctx, x - 4, y - 5, 3, 3, '#39ff14')
  px(ctx, x + 2, y - 5, 3, 3, '#39ff14')
  // Croak (throat puff on schedule tick)
  if (Math.sin(tick * 0.012 + idx * 2.7) > 0.88) {
    px(ctx, x - 2, y + 4, 5, 3, '#2a7a2a')
  }
  // Label
  ctx.fillStyle = T.dim
  ctx.font = '8px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(name.split('/').pop().slice(0, 14), x, y + 20)
  ctx.textAlign = 'left'
}


function drawLegend(ctx, zoom) {
  // Fixed-position legend (drawn in screen space, not world space)
  // Caller handles this by saving/restoring transform
  const items = [
    ['#2a4a2a', '🐊 Model'],
    [T.cyan, '〰 Workflow'],
    [T.yellow, '✦ Data'],
    ['#2a5a2a', '🐢 Run'],
    ['#2a6a2a', '🐸 Scheduled'],
  ]
  const lx = 12, ly = 12
  ctx.fillStyle = 'rgba(0,0,0,0.8)'
  ctx.fillRect(lx - 4, ly - 4, 130, items.length * 16 + 8)
  ctx.strokeStyle = 'rgba(57,255,20,0.2)'
  ctx.lineWidth = 1
  ctx.strokeRect(lx - 4, ly - 4, 130, items.length * 16 + 8)

  ctx.font = '10px "JetBrains Mono", monospace'
  items.forEach(([color, label], i) => {
    ctx.fillStyle = color
    ctx.fillRect(lx, ly + i * 16, 8, 8)
    ctx.fillStyle = T.muted
    ctx.fillText(label, lx + 14, ly + i * 16 + 8)
  })

  // Zoom indicator
  ctx.fillStyle = T.dim
  ctx.font = '9px "JetBrains Mono", monospace'
  ctx.fillText(`${Math.round(zoom * 100)}%`, lx, ly + items.length * 16 + 12)
}

// ── Main component with zoom/pan ─────────────────────────────────────────────

export function EcosystemView({ models, workflows, data, runs, serve }) {
  const canvasRef = useRef(null)
  const tickRef = useRef(0)
  const frameRef = useRef(null)
  const mouseRef = useRef({ x: 0, y: 0, worldX: 0, worldY: 0 })

  // Camera state
  const camRef = useRef({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 0.55 })
  const dragRef = useRef({ dragging: false, lastX: 0, lastY: 0 })

  // Layout
  const layoutRef = useRef(null)
  const layoutKey = `${models.length}-${workflows.length}-${data.length}`
  if (!layoutRef.current || layoutRef.current._key !== layoutKey) {
    layoutRef.current = { ...computeLayout(models, workflows, data), _key: layoutKey }
  }
  const { nodes, edges } = layoutRef.current

  // Frog positions for scheduled workflows
  const frogsRef = useRef(null)
  if (!frogsRef.current || frogsRef.current._key !== workflows.length) {
    frogsRef.current = {
      frogs: workflows.slice(0, 8).map((w, i) => ({
        ...w,
        x: WORLD_W / 2 + (hashStr(w.name + 'fx') % 400) - 200,
        y: WORLD_H / 2 + 180 + (hashStr(w.name + 'fy') % 100) - 50,
      })),
      _key: workflows.length,
    }
  }
  const frogs = frogsRef.current.frogs

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect()
      canvas.width = rect.width * dpr
      canvas.height = Math.max(500, rect.height) * dpr
      canvas.style.width = rect.width + 'px'
      canvas.style.height = Math.max(500, rect.height) + 'px'
    }
    resize()
    window.addEventListener('resize', resize)

    const ctx = canvas.getContext('2d')

    function draw() {
      const tick = tickRef.current++
      const { width, height } = canvas
      const cam = camRef.current
      ctx.clearRect(0, 0, width, height)

      // Apply camera transform
      ctx.save()
      ctx.translate(width / 2, height / 2)
      ctx.scale(cam.zoom * (width / 800), cam.zoom * (height / 600))
      ctx.translate(-cam.x, -cam.y)

      // Draw in world space
      drawWater(ctx, tick, WORLD_W, WORLD_H)

      // Vines behind everything
      edges.forEach(e => drawVine(ctx, e, tick))

      // Turtles on vine paths (slow!)
      runs.slice(0, 6).forEach((r, i) => {
        if (edges.length === 0) return
        const edge = edges[i % edges.length]
        const progress = ((tick * 0.001 + i * 0.18) % 1)
        drawTurtle(ctx, edge, progress, r, tick)
      })

      // Gators (models)
      const hovered = findNodeAt(mouseRef.current.worldX, mouseRef.current.worldY, nodes)
      nodes.forEach(n => drawGator(ctx, n, tick, n === hovered))

      // Frogs (scheduled workflows)
      frogs.forEach((f, i) => drawFrog(ctx, f.x, f.y, f.name, tick, i))

      ctx.restore()

      // UI overlay (screen space)
      drawLegend(ctx, cam.zoom)

      // Tooltip in screen space
      if (hovered) {
        drawScreenTooltip(ctx, hovered, mouseRef.current.x, mouseRef.current.y)
      }

      frameRef.current = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(frameRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [models, workflows, data, runs, serve, nodes, edges, frogs])

  // ── Event handlers ─────────────────────────────────────────────────────

  const screenToWorld = useCallback((sx, sy) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const cam = camRef.current
    const w = canvas.width, h = canvas.height
    const scaleX = cam.zoom * (w / 800)
    const scaleY = cam.zoom * (h / 600)
    return {
      x: (sx - w / 2) / scaleX + cam.x,
      y: (sy - h / 2) / scaleY + cam.y,
    }
  }, [])

  const handleMouseMove = useCallback((e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const sx = (e.clientX - rect.left) * dpr
    const sy = (e.clientY - rect.top) * dpr
    const world = screenToWorld(sx, sy)
    mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top, worldX: world.x, worldY: world.y }

    // Drag pan
    if (dragRef.current.dragging) {
      const cam = camRef.current
      const dx = (e.clientX - dragRef.current.lastX) / (cam.zoom * 1.5)
      const dy = (e.clientY - dragRef.current.lastY) / (cam.zoom * 1.5)
      cam.x -= dx
      cam.y -= dy
      dragRef.current.lastX = e.clientX
      dragRef.current.lastY = e.clientY
    }
  }, [screenToWorld])

  const handleWheel = useCallback((e) => {
    e.preventDefault()
    const cam = camRef.current
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    cam.zoom = Math.max(0.25, Math.min(2.5, cam.zoom * delta))
  }, [])

  const handleMouseDown = useCallback((e) => {
    dragRef.current = { dragging: true, lastX: e.clientX, lastY: e.clientY }
  }, [])

  const handleMouseUp = useCallback(() => {
    dragRef.current.dragging = false
  }, [])

  return h('div', { style: { position: 'relative', width: '100%', height: 'calc(100vh - 160px)', minHeight: '500px' } },
    h('canvas', {
      ref: canvasRef,
      onMouseMove: handleMouseMove,
      onWheel: handleWheel,
      onMouseDown: handleMouseDown,
      onMouseUp: handleMouseUp,
      onMouseLeave: handleMouseUp,
      style: { width: '100%', height: '100%', cursor: dragRef.current?.dragging ? 'grabbing' : 'grab', display: 'block' }
    }),
  )
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function findNodeAt(wx, wy, nodes) {
  for (const n of nodes) {
    if (wx >= n.x - 38 && wx <= n.x + 38 && wy >= n.y - 16 && wy <= n.y + 16) return n
  }
  return null
}

function drawScreenTooltip(ctx, node, sx, sy) {
  const lines = [node.name, node.type || '', node.dataCount > 0 ? `${node.dataCount} data artifacts` : ''].filter(Boolean)
  ctx.font = '11px "JetBrains Mono", monospace'
  const maxW = Math.max(...lines.map(l => ctx.measureText(l).width))
  const tw = maxW + 20, th = lines.length * 16 + 12
  const tx = Math.min(sx + 12, ctx.canvas.width / (window.devicePixelRatio||1) - tw - 10)
  const ty = Math.max(sy - th - 8, 8)

  ctx.fillStyle = 'rgba(0,0,0,0.92)'
  ctx.fillRect(tx, ty, tw, th)
  ctx.strokeStyle = T.green
  ctx.lineWidth = 1
  ctx.strokeRect(tx, ty, tw, th)

  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? T.green : i === 1 ? T.cyan : T.yellow
    ctx.font = i === 0 ? 'bold 11px "JetBrains Mono", monospace' : '10px "JetBrains Mono", monospace'
    ctx.fillText(line, tx + 8, ty + 14 + i * 16)
  })
}
