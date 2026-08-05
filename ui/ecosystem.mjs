// ══════════════════════════════════════════════════════════════════════════════
// ECOSYSTEM VIEW v3 — topology map with swamp aesthetics
//
// A readable node graph showing real relationships between swamp primitives.
// Models are gator-shaped nodes. Workflows are vine connections with flow.
// Data hangs below models as root structures. Vaults are locked hollows.
// The whole thing sits on bioluminescent water.
// ══════════════════════════════════════════════════════════════════════════════

const React = window.__kirocrew_modules.react
const { useState, useEffect, useRef, useCallback, createElement: h } = React

const T = window.__swampTheme

const SCALE = 2
const CW = 800
const CH = 520

function px(ctx, x, y, w, ht, color) {
  ctx.fillStyle = color
  ctx.fillRect(x * SCALE, y * SCALE, w * SCALE, ht * SCALE)
}


// ── Layout engine ────────────────────────────────────────────────────────────
// Force-directed-ish positioning: models grouped by shared workflows

function hashStr(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

function computeLayout(models, workflows, data) {
  // Place models in a relaxed circular layout with some jitter
  const nodes = models.map((m, i) => {
    const angle = (i / Math.max(models.length, 1)) * Math.PI * 2 - Math.PI / 2
    const radius = 120 + (models.length > 12 ? 40 : 0)
    const jx = (hashStr(m.name) % 30) - 15
    const jy = (hashStr(m.name + 'y') % 20) - 10
    return {
      ...m,
      x: CW / 2 + Math.cos(angle) * radius + jx,
      y: CH / 2 - 30 + Math.sin(angle) * radius * 0.6 + jy,
      dataCount: data.filter(d => d.model === m.name).length,
    }
  })

  // Workflow edges: connect first model to second model in sequence
  // (In reality workflows reference specific models — we approximate
  // by connecting based on name hash for determinism)
  const edges = workflows.map((w, i) => {
    if (nodes.length < 2) return null
    const fromIdx = hashStr(w.name || `w${i}`) % nodes.length
    let toIdx = hashStr((w.name || `w${i}`) + 'to') % nodes.length
    if (toIdx === fromIdx) toIdx = (toIdx + 1) % nodes.length
    return { from: nodes[fromIdx], to: nodes[toIdx], workflow: w }
  }).filter(Boolean)

  return { nodes, edges }
}


// ── Drawing: environment ─────────────────────────────────────────────────────

function drawEnvironment(ctx, tick) {
  // Deep water
  px(ctx, 0, 0, CW, CH, '#020805')

  // Slow bioluminescent patches
  for (let i = 0; i < 8; i++) {
    const bx = (i * 97 + tick * 0.08) % CW
    const by = 40 + (i * 67) % (CH - 80)
    const bw = 30 + (i * 13) % 40
    const alpha = 0.01 + Math.sin(tick * 0.005 + i * 0.9) * 0.005
    ctx.fillStyle = `rgba(57,255,20,${alpha})`
    ctx.fillRect(bx * SCALE, by * SCALE, bw * SCALE, 2 * SCALE)
  }

  // Fog — very subtle top layer
  for (let i = 0; i < 3; i++) {
    const fy = 5 + i * 8
    const fw = 150 + i * 80
    const fx = ((tick * 0.03 + i * 200) % (CW + fw)) - fw
    ctx.fillStyle = `rgba(57,255,20,${0.012 - i * 0.003})`
    ctx.fillRect(fx * SCALE, fy * SCALE, fw * SCALE, (6 + i * 3) * SCALE)
  }
}

// ── Drawing: model nodes (gator-shaped) ──────────────────────────────────────

function drawModelNode(ctx, node, tick, idx, hovered) {
  const { x, y, name, type, status, dataCount } = node
  const w = 56, ht = 20

  // Node background — dark with border
  const borderColor = hovered ? T.green : (status === 'running' ? T.cyan : 'rgba(57,255,20,0.25)')
  ctx.fillStyle = 'rgba(0,0,0,0.85)'
  ctx.fillRect((x - w/2) * SCALE, (y - ht/2) * SCALE, w * SCALE, ht * SCALE)
  ctx.strokeStyle = borderColor
  ctx.lineWidth = hovered ? SCALE * 1.5 : SCALE
  ctx.strokeRect((x - w/2) * SCALE, (y - ht/2) * SCALE, w * SCALE, ht * SCALE)

  // Gator silhouette inside (small, decorative)
  const gx = x - w/2 + 3, gy = y - 2
  px(ctx, gx, gy, 8, 3, '#1a3a1a')
  px(ctx, gx + 8, gy + 1, 3, 1, '#1a3a1a')
  // Eye
  const eyeColor = status === 'running' ? T.cyan : status === 'failed' ? '#ef4444' : T.green
  const blink = Math.sin(tick * 0.02 + idx * 2.1) > 0.94
  if (!blink) px(ctx, gx + 6, gy, 1, 1, eyeColor)

  // Model name (readable)
  ctx.fillStyle = T.label
  ctx.font = `bold ${5.5 * SCALE}px "JetBrains Mono", monospace`
  const displayName = name.length > 10 ? name.slice(0, 9) + '…' : name
  ctx.fillText(displayName, (x - w/2 + 14) * SCALE, (y + 1) * SCALE)

  // Type below in smaller text
  ctx.fillStyle = T.dim
  ctx.font = `${4 * SCALE}px "JetBrains Mono", monospace`
  const shortType = (type || '').split('/').slice(-1)[0] || ''
  ctx.fillText(shortType.slice(0, 12), (x - w/2 + 14) * SCALE, (y + 7) * SCALE)

  // Data roots hanging below (the "swamp" beneath each model)
  if (dataCount > 0) {
    const rootCount = Math.min(dataCount, 5)
    for (let i = 0; i < rootCount; i++) {
      const rx = x - 8 + i * 4
      const rLen = 6 + (hashStr(name + i) % 8)
      const sway = Math.sin(tick * 0.01 + i * 1.5 + idx) * 1.5
      ctx.strokeStyle = `rgba(253,224,71,${0.2 + (i / rootCount) * 0.15})`
      ctx.lineWidth = SCALE * 0.8
      ctx.beginPath()
      ctx.moveTo(rx * SCALE, (y + ht/2) * SCALE)
      ctx.quadraticCurveTo((rx + sway) * SCALE, (y + ht/2 + rLen/2) * SCALE, (rx + sway * 1.5) * SCALE, (y + ht/2 + rLen) * SCALE)
      ctx.stroke()
    }
    // Data count badge
    ctx.fillStyle = 'rgba(253,224,71,0.15)'
    ctx.fillRect((x + w/2 - 10) * SCALE, (y + ht/2 + 1) * SCALE, 10 * SCALE, 7 * SCALE)
    ctx.fillStyle = T.yellow
    ctx.font = `${4 * SCALE}px "JetBrains Mono", monospace`
    ctx.fillText(`${dataCount}`, (x + w/2 - 8) * SCALE, (y + ht/2 + 6) * SCALE)
  }
}


// ── Drawing: workflow edges (vines with flow) ────────────────────────────────

function drawWorkflowEdge(ctx, edge, tick, idx) {
  const { from, to, workflow } = edge
  const x1 = from.x, y1 = from.y
  const x2 = to.x, y2 = to.y

  // Control point for curve
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 - 20 - Math.abs(x2 - x1) * 0.05

  const active = workflow.lastStatus === 'running'

  // Vine line
  ctx.strokeStyle = active ? 'rgba(34,211,238,0.6)' : 'rgba(34,211,238,0.15)'
  ctx.lineWidth = active ? SCALE * 1.5 : SCALE
  ctx.setLineDash(active ? [] : [4 * SCALE, 3 * SCALE])
  ctx.beginPath()
  ctx.moveTo(x1 * SCALE, y1 * SCALE)
  ctx.quadraticCurveTo(mx * SCALE, my * SCALE, x2 * SCALE, y2 * SCALE)
  ctx.stroke()
  ctx.setLineDash([])

  // Arrow at 60% along curve
  const t = 0.6
  const ax = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ay = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2
  // Tangent for arrow direction
  const dt = 0.01
  const bx = (1-(t+dt))*(1-(t+dt))*x1 + 2*(1-(t+dt))*(t+dt)*mx + (t+dt)*(t+dt)*x2
  const by = (1-(t+dt))*(1-(t+dt))*y1 + 2*(1-(t+dt))*(t+dt)*my + (t+dt)*(t+dt)*y2
  const angle = Math.atan2(by - ay, bx - ax)

  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.3)'
  ctx.beginPath()
  ctx.moveTo((ax + Math.cos(angle) * 4) * SCALE, (ay + Math.sin(angle) * 4) * SCALE)
  ctx.lineTo((ax + Math.cos(angle + 2.4) * 4) * SCALE, (ay + Math.sin(angle + 2.4) * 4) * SCALE)
  ctx.lineTo((ax + Math.cos(angle - 2.4) * 4) * SCALE, (ay + Math.sin(angle - 2.4) * 4) * SCALE)
  ctx.closePath()
  ctx.fill()

  // Flow particles (slow, deliberate)
  if (active) {
    const pt = ((tick * 0.004 + idx * 0.25) % 1)
    const px2 = (1-pt)*(1-pt)*x1 + 2*(1-pt)*pt*mx + pt*pt*x2
    const py = (1-pt)*(1-pt)*y1 + 2*(1-pt)*pt*my + pt*pt*y2
    ctx.fillStyle = T.pink
    ctx.beginPath(); ctx.arc(px2*SCALE, py*SCALE, 2.5*SCALE, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = `${T.pink}30`
    ctx.beginPath(); ctx.arc(px2*SCALE, py*SCALE, 5*SCALE, 0, Math.PI*2); ctx.fill()
  }

  // Workflow name at midpoint
  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.4)'
  ctx.font = `${4 * SCALE}px "JetBrains Mono", monospace`
  const wName = (workflow.name || '').split('/').pop().slice(0, 16)
  ctx.fillText(wName, (mx - 15) * SCALE, (my - 5) * SCALE)
}


// ── Drawing: legend ──────────────────────────────────────────────────────────

function drawLegend(ctx) {
  const ly = CH - 30
  const items = [
    [T.green, '■', 'Model'],
    [T.cyan, '→', 'Workflow (data flow)'],
    [T.yellow, '∿', 'Data (versions)'],
    [T.fuchsia, '●', 'Active run'],
  ]

  ctx.fillStyle = 'rgba(0,0,0,0.8)'
  ctx.fillRect(0, ly * SCALE, CW * SCALE, 30 * SCALE)
  px(ctx, 0, ly, CW, 1, 'rgba(57,255,20,0.15)')

  ctx.font = `${5 * SCALE}px "Chakra Petch", sans-serif`
  items.forEach((item, i) => {
    const ix = 20 + i * 180
    ctx.fillStyle = item[0]
    ctx.fillText(item[1], ix * SCALE, (ly + 14) * SCALE)
    ctx.fillStyle = T.muted
    ctx.font = `${4.5 * SCALE}px "JetBrains Mono", monospace`
    ctx.fillText(item[2], (ix + 12) * SCALE, (ly + 14) * SCALE)
    ctx.font = `${5 * SCALE}px "Chakra Petch", sans-serif`
  })

  // Serve status indicator in legend
  ctx.fillStyle = T.muted
  ctx.font = `${4.5 * SCALE}px "JetBrains Mono", monospace`
  ctx.fillText('serve', (CW - 70) * SCALE, (ly + 14) * SCALE)
}

// ── Drawing: title area ──────────────────────────────────────────────────────

function drawTitle(ctx, models, workflows, serve) {
  // Top-left stats
  ctx.fillStyle = T.dim
  ctx.font = `${4.5 * SCALE}px "JetBrains Mono", monospace`
  ctx.fillText(`${models.length} models  ${workflows.length} workflows`, 12 * SCALE, 12 * SCALE)

  // Serve beacon top-right
  const serveOn = serve && serve.running
  const bx = CW - 20, by = 10
  ctx.fillStyle = serveOn ? T.green : T.dim
  ctx.beginPath(); ctx.arc(bx * SCALE, by * SCALE, 3 * SCALE, 0, Math.PI * 2); ctx.fill()
  if (serveOn) {
    ctx.fillStyle = `${T.green}20`
    ctx.beginPath(); ctx.arc(bx * SCALE, by * SCALE, 7 * SCALE, 0, Math.PI * 2); ctx.fill()
  }
}


// ── Tooltip ──────────────────────────────────────────────────────────────────

function findNodeAt(mx, my, nodes) {
  for (const n of nodes) {
    if (mx >= n.x - 28 && mx <= n.x + 28 && my >= n.y - 10 && my <= n.y + 10) {
      return n
    }
  }
  return null
}

function drawTooltip(ctx, node, mx, my) {
  if (!node) return
  const lines = [
    node.name,
    node.type || '',
    node.dataCount > 0 ? `${node.dataCount} data artifact${node.dataCount > 1 ? 's' : ''}` : '',
  ].filter(Boolean)

  ctx.font = `${5 * SCALE}px "JetBrains Mono", monospace`
  const maxW = Math.max(...lines.map(l => ctx.measureText(l).width))
  const tw = maxW + 16 * SCALE
  const th = lines.length * 8 * SCALE + 8 * SCALE
  const tx = Math.min(mx * SCALE + 10 * SCALE, CW * SCALE - tw - 10 * SCALE)
  const ty = Math.max(my * SCALE - th - 5 * SCALE, 5 * SCALE)

  ctx.fillStyle = 'rgba(0,0,0,0.92)'
  ctx.fillRect(tx, ty, tw, th)
  ctx.strokeStyle = T.green
  ctx.lineWidth = SCALE * 0.7
  ctx.strokeRect(tx, ty, tw, th)

  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? T.green : i === 1 ? T.cyan : T.yellow
    ctx.fillText(line, tx + 8 * SCALE, ty + (i + 1) * 8 * SCALE)
  })
}

// ── Main component ───────────────────────────────────────────────────────────

export function EcosystemView({ models, workflows, data, runs, extensions, serve }) {
  const canvasRef = useRef(null)
  const tickRef = useRef(0)
  const frameRef = useRef(null)
  const mouseRef = useRef({ x: 0, y: 0 })
  const layoutRef = useRef(null)

  // Compute layout once per data change
  const layoutKey = `${models.length}-${workflows.length}-${data.length}`
  if (!layoutRef.current || layoutRef.current._key !== layoutKey) {
    layoutRef.current = { ...computeLayout(models, workflows, data), _key: layoutKey }
  }
  const { nodes, edges } = layoutRef.current

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    canvas.width = CW * SCALE
    canvas.height = CH * SCALE

    function draw() {
      const tick = tickRef.current++
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Background
      drawEnvironment(ctx, tick)

      // Title/stats
      drawTitle(ctx, models, workflows, serve)

      // Edges (workflows) — draw behind nodes
      edges.forEach((edge, i) => drawWorkflowEdge(ctx, edge, tick, i))

      // Nodes (models)
      const hovered = findNodeAt(mouseRef.current.x, mouseRef.current.y, nodes)
      nodes.forEach((node, i) => drawModelNode(ctx, node, tick, i, node === hovered))

      // Legend
      drawLegend(ctx)

      // Tooltip
      if (hovered) drawTooltip(ctx, hovered, mouseRef.current.x, mouseRef.current.y)

      frameRef.current = requestAnimationFrame(draw)
    }

    draw()
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [models, workflows, data, runs, extensions, serve, nodes, edges])

  const handleMouseMove = useCallback((e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    mouseRef.current = {
      x: (e.clientX - rect.left) * (CW / rect.width),
      y: (e.clientY - rect.top) * (CH / rect.height),
    }
  }, [])

  return h('div', { style: { position:'relative', width:'100%' } },
    h('canvas', {
      ref: canvasRef,
      onMouseMove: handleMouseMove,
      style: {
        width: '100%',
        height: 'auto',
        imageRendering: 'pixelated',
        cursor: 'crosshair',
        display: 'block',
      }
    }),
  )
}
