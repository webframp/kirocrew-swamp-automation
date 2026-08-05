// ══════════════════════════════════════════════════════════════════════════════
// ECOSYSTEM VIEW v4.2
// Playful topology with zoom/pan, inverse font scaling, interactive tooltips,
// frog tooltips, font injection, model method execution, sound palette.
// ══════════════════════════════════════════════════════════════════════════════

const React = window.__kirocrew_modules.react
const { useAppApi } = window.__kirocrew_modules['@kirocrew/app-sdk']
const { Volume2, VolumeX } = window.__kirocrew_modules['lucide-react']
const { useState, useEffect, useRef, useCallback, createElement: h } = React

import * as Sound from './sounds.mjs'

const T = window.__swampTheme

const WORLD_W = 1400, WORLD_H = 900

function px(ctx, x, y, w, ht, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, ht) }
function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h) }

// ── Font injection ───────────────────────────────────────────────────────────
let fontsInjected = false
function injectFonts() {
  if (fontsInjected) return
  fontsInjected = true
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Orbitron:wght@500;700;900&display=swap'
  document.head.appendChild(link)
}


// ── Layout ───────────────────────────────────────────────────────────────────

// Repulsion pass: nudge overlapping entities apart (axis-aware for text)
function resolveOverlaps(entities, minDistX, minDistY) {
  for (let iter = 0; iter < 20; iter++) {
    let moved = false
    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const a = entities[i], b = entities[j]
        const dx = b.x - a.x, dy = b.y - a.y
        const overlapX = minDistX - Math.abs(dx)
        const overlapY = minDistY - Math.abs(dy)
        if (overlapX > 0 && overlapY > 0) {
          // Push apart along the axis with less overlap
          if (overlapX < overlapY) {
            const push = overlapX / 2 + 1
            const sign = dx >= 0 ? 1 : -1
            a.x -= sign * push; b.x += sign * push
          } else {
            const push = overlapY / 2 + 1
            const sign = dy >= 0 ? 1 : -1
            a.y -= sign * push; b.y += sign * push
          }
          moved = true
        }
      }
    }
    if (!moved) break
  }
}

function computeLayout(models, workflows, data) {
  const cx = WORLD_W / 2, cy = WORLD_H / 2
  const radius = Math.min(320, 100 + models.length * 13)

  // Gators in circular layout with jitter
  const nodes = models.map((m, i) => {
    const angle = (i / Math.max(models.length, 1)) * Math.PI * 2 - Math.PI / 2
    const r = radius + (hashStr(m.name) % 50) - 25
    const jx = (hashStr(m.name + 'jx') % 40) - 20
    const jy = (hashStr(m.name + 'jy') % 30) - 15
    return {
      ...m, idx: i,
      x: cx + Math.cos(angle) * r + jx,
      y: cy + Math.sin(angle) * r * 0.65 + jy,
      dataCount: data.filter(d => d.model === m.name).length,
    }
  })

  // Resolve gator-gator overlaps (100px horizontal, 65px vertical for labels)
  resolveOverlaps(nodes, 110, 70)

  // Frogs in outer ring, offset from gator angles
  const frogRadius = radius + 130
  const frogs = workflows.slice(0, 8).map((w, i) => {
    const angle = ((i + 0.5) / Math.max(workflows.slice(0, 8).length, 1)) * Math.PI * 2 + Math.PI / 4
    const r = frogRadius + (hashStr(w.name + 'fr') % 40) - 20
    return {
      ...w,
      x: cx + Math.cos(angle) * r * 0.85,
      y: cy + Math.sin(angle) * r * 0.55,
    }
  })

  // Resolve frog-frog overlaps (70px horizontal, 50px vertical)
  resolveOverlaps(frogs, 70, 50)

  // Resolve frog-gator overlaps (axis-aware: 100px horizontal, 70px vertical)
  for (let iter = 0; iter < 10; iter++) {
    let moved = false
    for (const frog of frogs) {
      for (const node of nodes) {
        const dx = frog.x - node.x, dy = frog.y - node.y
        const overlapX = 100 - Math.abs(dx)
        const overlapY = 70 - Math.abs(dy)
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY) {
            frog.x += (dx >= 0 ? 1 : -1) * (overlapX + 2)
          } else {
            frog.y += (dy >= 0 ? 1 : -1) * (overlapY + 2)
          }
          moved = true
        }
      }
    }
    if (!moved) break
  }

  // Workflow edges
  const edges = workflows.map((w, i) => {
    if (nodes.length < 2) return null
    const fi = hashStr(w.name || `w${i}`) % nodes.length
    let ti = hashStr((w.name || '') + 'to') % nodes.length
    if (ti === fi) ti = (ti + 1) % nodes.length
    return { from: nodes[fi], to: nodes[ti], workflow: w, idx: i }
  }).filter(Boolean)

  // Compute vine label positions and resolve their overlaps
  const vineLabelW = 100, vineLabelH = 14
  edges.forEach(e => {
    const x1 = e.from.x, y1 = e.from.y, x2 = e.to.x, y2 = e.to.y
    const mx = (x1 + x2) / 2
    const my = (y1 + y2) / 2 - 35 - Math.abs(x2 - x1) * 0.04
    e.labelX = mx
    e.labelY = my - 10
  })

  // Push vine labels away from gators (large clearance zone: gator labels extend far)
  for (let iter = 0; iter < 12; iter++) {
    let moved = false
    for (const e of edges) {
      for (const n of nodes) {
        const dx = e.labelX - n.x, dy = e.labelY - n.y
        // Gator zone: 60px horizontal from center, 45px above and 40px below center
        const ox = (vineLabelW / 2 + 60) - Math.abs(dx)
        const oy = (dy < 0) ? (vineLabelH / 2 + 45) - Math.abs(dy) : (vineLabelH / 2 + 40) - Math.abs(dy)
        if (ox > 0 && oy > 0) {
          // Push in the direction with less overlap; prefer vertical
          if (Math.abs(dy) < 30) {
            // Too close vertically — push away from gator center
            e.labelY += (dy >= 0 ? 1 : -1) * (oy + 6)
          } else {
            e.labelY += (dy >= 0 ? 1 : -1) * (oy + 4)
          }
          moved = true
        }
      }
      // Also push away from frogs
      for (const f of frogs) {
        const dx = e.labelX - f.x, dy = e.labelY - f.y
        const ox = (vineLabelW / 2 + 40) - Math.abs(dx)
        const oy = (vineLabelH / 2 + 30) - Math.abs(dy)
        if (ox > 0 && oy > 0) {
          e.labelY += (dy >= 0 ? 1 : -1) * (oy + 4)
          moved = true
        }
      }
    }
    if (!moved) break
  }

  // Push vine labels away from each other
  for (let iter = 0; iter < 10; iter++) {
    let moved = false
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        const a = edges[i], b = edges[j]
        const dx = b.labelX - a.labelX, dy = b.labelY - a.labelY
        const ox = vineLabelW - Math.abs(dx)
        const oy = (vineLabelH + 4) - Math.abs(dy)
        if (ox > 0 && oy > 0) {
          const push = oy / 2 + 3
          a.labelY -= push; b.labelY += push
          moved = true
        }
      }
    }
    if (!moved) break
  }

  return { nodes, edges, frogs }
}

// ── Drawing: water + atmosphere ──────────────────────────────────────────────

function drawWater(ctx, tick) {
  px(ctx, 0, 0, WORLD_W, WORLD_H, '#020805')
  for (let i = 0; i < 15; i++) {
    const bx = ((i * 97 + tick * 0.12) % WORLD_W)
    const by = 60 + (i * 71) % (WORLD_H - 120)
    const bw = 40 + (i * 17) % 60
    const alpha = 0.012 + Math.sin(tick * 0.004 + i * 0.8) * 0.006
    ctx.fillStyle = `rgba(57,255,20,${alpha})`
    ctx.fillRect(bx, by, bw, 2)
  }
  // Fog
  for (let i = 0; i < 5; i++) {
    const fx = ((tick * 0.03 + i * 300) % (WORLD_W + 400)) - 200
    const fy = 10 + i * 25
    ctx.fillStyle = `rgba(57,255,20,${0.018 - i * 0.003})`
    ctx.fillRect(fx, fy, 250 + i * 60, 12 + i * 6)
  }
}


// ── Drawing: gator (model) ───────────────────────────────────────────────────

function drawGator(ctx, node, tick, hovered, zoom) {
  const { x, y, name, type, status, dataCount, idx } = node

  // Mud bank
  ctx.fillStyle = '#1a1507'
  ctx.beginPath(); ctx.ellipse(x, y + 14, 40, 10, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#2a2510'
  ctx.beginPath(); ctx.ellipse(x, y + 12, 36, 6, 0, 0, Math.PI); ctx.fill()
  // Grass
  for (let i = 0; i < 5; i++) {
    const gx = x - 30 + i * 14 + (hashStr(name + i) % 8)
    ctx.fillStyle = `rgba(57,255,20,${0.12 + (hashStr(name+i+'g') % 10) * 0.01})`
    ctx.fillRect(gx, y + 5 - (hashStr(name+i+'h') % 6), 2, 4 + hashStr(name+i+'l') % 5)
  }

  // Gator body
  const bx = x - 22, by = y - 5
  px(ctx, bx, by, 38, 9, '#1a3a1a')
  px(ctx, bx + 2, by + 2, 34, 5, '#2a4a2a')
  // Snout
  px(ctx, bx + 38, by + 2, 12, 5, '#1a3a1a')
  px(ctx, bx + 48, by + 3, 4, 2, '#0a0a0a')
  // Tail
  px(ctx, bx - 10, by + 3, 10, 4, '#1a3a1a')
  px(ctx, bx - 16, by + 5, 7, 3, '#1a3a1a')
  px(ctx, bx - 20, by + 6, 5, 2, '#1a3a1a')
  // Scutes
  for (let i = 0; i < 5; i++) px(ctx, bx + 6 + i * 7, by, 4, 2, '#3a5a3a')
  // Eyes
  const eyeColor = status === 'running' ? T.cyan : status === 'failed' ? '#ef4444' : T.green
  const blink = Math.sin(tick * 0.018 + idx * 2.1) > 0.94
  if (!blink) {
    px(ctx, bx + 32, by, 4, 4, eyeColor)
    ctx.fillStyle = `${eyeColor}25`
    ctx.fillRect(bx + 30, by - 2, 8, 8)
  }

  // Hover ring
  if (hovered) {
    ctx.strokeStyle = T.green
    ctx.lineWidth = 2
    ctx.setLineDash([4, 3])
    ctx.beginPath(); ctx.ellipse(x, y + 2, 48, 20, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])
  }

  // ── Labels (scale inversely with zoom) ─────────────────────────────────
  const labelSize = Math.max(10, Math.min(14, 11 / zoom))
  const subSize = Math.max(8, Math.min(11, 9 / zoom))

  // Name
  ctx.fillStyle = hovered ? T.green : T.label
  ctx.font = `600 ${labelSize}px "JetBrains Mono", monospace`
  ctx.textAlign = 'center'
  const displayName = name.length > 20 ? name.slice(0, 19) + '…' : name
  ctx.fillText(displayName, x, y - 18)

  // Type
  if (type) {
    ctx.fillStyle = T.dim
    ctx.font = `${subSize}px "JetBrains Mono", monospace`
    ctx.fillText(type.split('/').slice(-1)[0].slice(0, 22), x, y + 30)
  }
  ctx.textAlign = 'left'

  // ── Fireflies (data) ───────────────────────────────────────────────────
  if (dataCount > 0) {
    const n = Math.min(dataCount, 8)
    for (let i = 0; i < n; i++) {
      const a = (tick * 0.003 + i * (Math.PI * 2 / n) + idx * 0.4) % (Math.PI * 2)
      const dist = 35 + Math.sin(tick * 0.005 + i * 2.3) * 8
      const fx = x + Math.cos(a) * dist
      const fy = y + Math.sin(a) * dist * 0.4 + 12
      const br = 0.3 + Math.sin(tick * 0.02 + i * 1.6 + idx) * 0.25
      ctx.fillStyle = `rgba(253,224,71,${br})`
      ctx.beginPath(); ctx.arc(fx, fy, 2.5 + br, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = `rgba(253,224,71,${br * 0.12})`
      ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI * 2); ctx.fill()
    }
    // Data count
    ctx.fillStyle = T.yellow
    ctx.font = `bold ${subSize}px "JetBrains Mono", monospace`
    ctx.textAlign = 'center'
    ctx.fillText(`${dataCount}`, x + 40, y + 20)
    ctx.textAlign = 'left'
  }
}


// ── Drawing: vines (workflows) ───────────────────────────────────────────────

function drawVine(ctx, edge, tick, zoom) {
  const { from, to, workflow, idx } = edge
  const x1 = from.x, y1 = from.y, x2 = to.x, y2 = to.y
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 - 35 - Math.abs(x2 - x1) * 0.04
  const active = workflow.lastStatus === 'running'

  ctx.strokeStyle = active ? 'rgba(34,211,238,0.55)' : 'rgba(34,211,238,0.15)'
  ctx.lineWidth = active ? 2.5 : 1.5
  ctx.setLineDash(active ? [] : [6, 5])
  ctx.beginPath()
  ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2)
  ctx.stroke()
  ctx.setLineDash([])

  // Arrow
  const t = 0.6
  const ax = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ay = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2
  const bx2 = (1-(t+.02))*(1-(t+.02))*x1 + 2*(1-(t+.02))*(t+.02)*mx + (t+.02)*(t+.02)*x2
  const by2 = (1-(t+.02))*(1-(t+.02))*y1 + 2*(1-(t+.02))*(t+.02)*my + (t+.02)*(t+.02)*y2
  const angle = Math.atan2(by2 - ay, bx2 - ax)
  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.3)'
  ctx.beginPath()
  ctx.moveTo(ax + Math.cos(angle) * 7, ay + Math.sin(angle) * 7)
  ctx.lineTo(ax + Math.cos(angle + 2.5) * 7, ay + Math.sin(angle + 2.5) * 7)
  ctx.lineTo(ax + Math.cos(angle - 2.5) * 7, ay + Math.sin(angle - 2.5) * 7)
  ctx.closePath(); ctx.fill()

  // Slow flow particle
  if (active) {
    const pt = ((tick * 0.0015 + idx * 0.25) % 1)
    const ppx = (1-pt)*(1-pt)*x1 + 2*(1-pt)*pt*mx + pt*pt*x2
    const ppy = (1-pt)*(1-pt)*y1 + 2*(1-pt)*pt*my + pt*pt*y2
    ctx.fillStyle = T.pink
    ctx.beginPath(); ctx.arc(ppx, ppy, 4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = `${T.pink}20`
    ctx.beginPath(); ctx.arc(ppx, ppy, 9, 0, Math.PI * 2); ctx.fill()
  }

  // Workflow label (scaled, using pre-computed collision-free position)
  const lblSize = Math.max(8, Math.min(11, 9 / zoom))
  ctx.fillStyle = active ? T.cyan : 'rgba(34,211,238,0.4)'
  ctx.font = `${lblSize}px "JetBrains Mono", monospace`
  ctx.textAlign = 'center'
  ctx.fillText((workflow.name || '').split('/').pop().slice(0, 22), edge.labelX, edge.labelY)
  ctx.textAlign = 'left'
}

// ── Drawing: turtle (run) on vine path ───────────────────────────────────────

function drawTurtle(ctx, edge, progress, run, tick) {
  const { from, to } = edge
  const x1 = from.x, y1 = from.y, x2 = to.x, y2 = to.y
  const mx = (x1+x2)/2, my = (y1+y2)/2 - 35 - Math.abs(x2-x1)*0.04
  const t = progress
  const tx = (1-t)*(1-t)*x1 + 2*(1-t)*t*mx + t*t*x2
  const ty = (1-t)*(1-t)*y1 + 2*(1-t)*t*my + t*t*y2

  const failed = run.status === 'failed'
  const done = run.status === 'succeeded' || run.status === 'success'
  const c = failed ? '#5a2a1a' : done ? '#2a5a2a' : '#2a4a4a'

  px(ctx, tx - 7, ty - 4, 14, 9, c)
  px(ctx, tx - 5, ty - 2, 10, 5, '#3a5a3a')
  const dir = x2 > x1 ? 1 : -1
  px(ctx, tx + dir * 7, ty - 1, 5, 4, '#1a3a1a')
  const lo = Math.sin(tick * 0.025) * 2
  px(ctx, tx - 6, ty + 5 + lo, 4, 3, '#1a3a1a')
  px(ctx, tx + 3, ty + 5 - lo, 4, 3, '#1a3a1a')
  if (failed) { px(ctx, tx - 2, ty - 3, 2, 6, '#ef4444'); px(ctx, tx - 3, ty, 6, 2, '#ef4444') }
  // Wake
  ctx.fillStyle = 'rgba(34,211,238,0.05)'
  ctx.fillRect(tx - dir * 10, ty + 3, 8, 2)
}


// ── Drawing: frog (scheduled workflow) ───────────────────────────────────────

function drawFrog(ctx, frog, tick, idx, hovered, zoom) {
  const { x, y, name } = frog
  // Lily pad
  ctx.fillStyle = '#0a3a0a'
  ctx.beginPath(); ctx.ellipse(x, y + 7, 14, 6, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#072a07'
  ctx.beginPath(); ctx.ellipse(x, y + 8, 11, 4, 0, 0, Math.PI * 2); ctx.fill()
  // Body
  px(ctx, x - 6, y - 3, 12, 8, '#1a5a1a')
  px(ctx, x - 4, y - 1, 8, 5, '#2a6a2a')
  // Eyes
  px(ctx, x - 5, y - 6, 4, 3, '#39ff14')
  px(ctx, x + 2, y - 6, 4, 3, '#39ff14')
  // Croak
  if (Math.sin(tick * 0.01 + idx * 2.7) > 0.88) {
    px(ctx, x - 3, y + 4, 6, 4, '#2a7a2a')
  }
  // Hover
  if (hovered) {
    ctx.strokeStyle = T.green
    ctx.lineWidth = 1.5
    ctx.setLineDash([3, 2])
    ctx.beginPath(); ctx.ellipse(x, y + 2, 18, 14, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])
  }
  // Label
  const lblSize = Math.max(8, Math.min(11, 9 / zoom))
  ctx.fillStyle = hovered ? T.green : T.dim
  ctx.font = `${lblSize}px "JetBrains Mono", monospace`
  ctx.textAlign = 'center'
  ctx.fillText((name || '').split('/').pop().slice(0, 16), x, y + 22)
  ctx.textAlign = 'left'
}

// ── Drawing: legend (screen space) ───────────────────────────────────────────

function drawLegend(ctx, zoom, canvasW) {
  const items = [
    ['#2a4a2a', '🐊', 'Model'],
    [T.cyan, '〰', 'Workflow'],
    [T.yellow, '✦', 'Data artifact'],
    ['#3a5a3a', '🐢', 'Run (in flight)'],
    ['#2a6a2a', '🐸', 'Scheduled'],
  ]
  const lx = 10, ly = 10
  const pw = 140, ph = items.length * 18 + 26

  ctx.fillStyle = 'rgba(0,0,0,0.85)'
  ctx.fillRect(lx, ly, pw, ph)
  ctx.strokeStyle = 'rgba(57,255,20,0.2)'
  ctx.lineWidth = 1
  ctx.strokeRect(lx, ly, pw, ph)

  ctx.font = '10px "JetBrains Mono", monospace'
  items.forEach(([color, icon, label], i) => {
    ctx.fillStyle = color
    ctx.fillText(icon, lx + 8, ly + 16 + i * 18)
    ctx.fillStyle = T.muted
    ctx.fillText(label, lx + 26, ly + 16 + i * 18)
  })
  // Zoom
  ctx.fillStyle = T.dim
  ctx.font = '9px "JetBrains Mono", monospace'
  ctx.fillText(`zoom: ${Math.round(zoom * 100)}%`, lx + 8, ly + ph - 8)
}


// ── Hit detection ────────────────────────────────────────────────────────────

function findHit(wx, wy, nodes, frogs) {
  for (const n of nodes) {
    if (wx >= n.x - 42 && wx <= n.x + 42 && wy >= n.y - 20 && wy <= n.y + 20) {
      return { type: 'model', entity: n }
    }
  }
  for (const f of frogs) {
    if (wx >= f.x - 16 && wx <= f.x + 16 && wy >= f.y - 10 && wy <= f.y + 14) {
      return { type: 'frog', entity: f }
    }
  }
  return null
}

// ── Interactive tooltip (React overlay) ──────────────────────────────────────

function Tooltip({ hit, screenX, screenY, onRun, onClose, api }) {
  if (!hit) return null
  const { type, entity } = hit
  const [runState, setRunState] = useState(null)
  const [methods, setMethods] = useState(null) // null = loading, [] = none found
  const [methodsError, setMethodsError] = useState(null)

  // Fetch model methods when tooltip opens on a model
  useEffect(() => {
    if (type !== 'model') return
    setMethods(null); setMethodsError(null)
    api.get(`/apps/swamp-automation/api/model/describe?model=${encodeURIComponent(entity.name)}`)
      .then(data => {
        // model.get returns methods as an array or within the definition
        const m = data.methods || data.definition?.methods || []
        const methodNames = Array.isArray(m) ? m.map(x => typeof x === 'string' ? x : x.name || x) : Object.keys(m)
        setMethods(methodNames.length > 0 ? methodNames : ['sync', 'lookup'])
      })
      .catch(err => {
        setMethodsError(err.message || 'failed to load methods')
        setMethods(['sync', 'lookup']) // fallback
      })
  }, [type, entity.name, api])

  const doRun = async (method) => {
    setRunState({ method, status: 'running' })
    Sound.rumbleSound()
    try {
      await onRun(entity.name, method)
      setRunState({ method, status: 'done', message: `${method} completed` })
      Sound.successSound()
    } catch (err) {
      setRunState({ method, status: 'error', message: err.message || String(err) })
      Sound.errorSound()
    }
  }

  const style = {
    position: 'absolute',
    left: `${Math.min(screenX + 12, window.innerWidth - 300)}px`,
    top: `${Math.max(screenY - 10, 10)}px`,
    background: 'rgba(0,0,0,0.94)',
    border: `1px solid ${T.green}`,
    padding: '10px 14px',
    fontFamily: '"JetBrains Mono", monospace',
    fontSize: '11px',
    color: T.label,
    zIndex: 100,
    minWidth: '200px',
    maxWidth: '300px',
    pointerEvents: 'auto',
  }

  const header = { color: T.green, fontSize: '12px', fontWeight: 600, marginBottom: '6px' }
  const row = { color: T.muted, fontSize: '10px', marginBottom: '3px' }

  const btnBase = {
    padding: '4px 10px', fontSize: '9px',
    fontFamily: '"Chakra Petch", sans-serif', textTransform: 'uppercase',
    letterSpacing: '0.06em', cursor: 'pointer',
    marginRight: '6px', marginTop: '6px', borderRadius: 0, transition: 'all 0.15s',
  }
  const btnIdle = { ...btnBase, background: 'rgba(57,255,20,0.1)', border: `1px solid ${T.green}50`, color: T.green }
  const btnRunning = { ...btnBase, background: 'rgba(34,211,238,0.15)', border: `1px solid ${T.cyan}`, color: T.cyan, cursor: 'wait' }
  const btnDone = { ...btnBase, background: 'rgba(57,255,20,0.2)', border: `1px solid ${T.green}`, color: T.green }
  const btnError = { ...btnBase, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444' }

  const getButtonStyle = (method) => {
    if (!runState || runState.method !== method) return btnIdle
    if (runState.status === 'running') return btnRunning
    if (runState.status === 'done') return btnDone
    if (runState.status === 'error') return btnError
    return btnIdle
  }
  const getButtonLabel = (method) => {
    if (!runState || runState.method !== method) return method
    if (runState.status === 'running') return `${method} ⟳`
    if (runState.status === 'done') return `✓ ${method}`
    if (runState.status === 'error') return `✗ ${method}`
    return method
  }

  if (type === 'model') {
    return h('div', { style, onClick: (e) => e.stopPropagation() },
      h('div', { style: header }, entity.name),
      h('div', { style: { ...row, color: T.cyan } }, entity.type || 'unknown type'),
      h('div', { style: row }, `Status: ${entity.status || 'idle'}`),
      entity.dataCount > 0 && h('div', { style: { ...row, color: T.yellow } }, `${entity.dataCount} data artifact${entity.dataCount > 1 ? 's' : ''}`),
      h('div', { style: { marginTop: '8px', borderTop: `1px solid rgba(57,255,20,0.2)`, paddingTop: '8px' } },
        h('div', { style: { fontSize: '9px', color: T.dim, marginBottom: '4px', fontFamily: '"Chakra Petch", sans-serif', textTransform: 'uppercase', letterSpacing: '0.1em' } }, 'Methods'),
        methods === null
          ? h('div', { style: { ...row, color: T.dim, fontStyle: 'italic' } }, 'loading...')
          : h('div', { style: { display: 'flex', flexWrap: 'wrap' } },
              methods.map(m => h('button', {
                key: m,
                style: getButtonStyle(m),
                disabled: runState?.status === 'running',
                onClick: () => doRun(m),
              }, getButtonLabel(m)))
            ),
        methodsError && h('div', { style: { ...row, color: T.dim, fontSize: '8px', marginTop: '4px' } }, `(${methodsError})`),
      ),
      runState && runState.status !== 'running' && h('div', {
        style: {
          marginTop: '8px', padding: '6px 8px',
          background: runState.status === 'error' ? 'rgba(239,68,68,0.08)' : 'rgba(57,255,20,0.06)',
          border: `1px solid ${runState.status === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(57,255,20,0.2)'}`,
          fontSize: '9px', color: runState.status === 'error' ? '#ef4444' : T.green,
          fontFamily: '"JetBrains Mono", monospace', wordBreak: 'break-word',
        }
      }, runState.message),
      h('div', { style: { ...row, marginTop: '8px', color: T.dim, fontStyle: 'italic', fontSize: '9px' } }, 'click elsewhere to dismiss'),
    )
  }

  if (type === 'frog') {
    const doRunWorkflow = async () => {
      setRunState({ method: 'run', status: 'running' })
      try {
        await api.post('/apps/swamp-automation/api/workflow/run', { workflow: entity.name })
        setRunState({ method: 'run', status: 'done', message: `Workflow ${entity.name} triggered` })
      } catch (err) {
        setRunState({ method: 'run', status: 'error', message: err.message || String(err) })
      }
    }

    return h('div', { style, onClick: (e) => e.stopPropagation() },
      h('div', { style: header }, (entity.name || '').split('/').pop()),
      h('div', { style: { ...row, color: T.fuchsia } }, 'Scheduled workflow'),
      entity.jobs && h('div', { style: row }, `${entity.jobs} job${entity.jobs > 1 ? 's' : ''}`),
      entity.lastStatus && h('div', { style: row }, `Last: ${entity.lastStatus}`),
      entity.lastRun && h('div', { style: row }, `Run: ${entity.lastRun}`),
      h('div', { style: { marginTop: '8px', borderTop: `1px solid rgba(217,70,239,0.2)`, paddingTop: '8px' } },
        h('button', {
          style: getButtonStyle('run'),
          disabled: runState?.status === 'running',
          onClick: doRunWorkflow,
        }, getButtonLabel('run')),
      ),
      runState && runState.status !== 'running' && h('div', {
        style: {
          marginTop: '8px', padding: '6px 8px',
          background: runState.status === 'error' ? 'rgba(239,68,68,0.08)' : 'rgba(217,70,239,0.06)',
          border: `1px solid ${runState.status === 'error' ? 'rgba(239,68,68,0.3)' : 'rgba(217,70,239,0.2)'}`,
          fontSize: '9px', color: runState.status === 'error' ? '#ef4444' : T.fuchsia,
          fontFamily: '"JetBrains Mono", monospace', wordBreak: 'break-word',
        }
      }, runState.message),
      h('div', { style: { ...row, marginTop: '6px', color: T.dim, fontStyle: 'italic', fontSize: '9px' } }, 'click elsewhere to dismiss'),
    )
  }

  return null
}


// ── Main component ───────────────────────────────────────────────────────────

export function EcosystemView({ models, workflows, data, runs, serve }) {
  const canvasRef = useRef(null)
  const tickRef = useRef(0)
  const frameRef = useRef(null)
  const mouseRef = useRef({ x: 0, y: 0, worldX: 0, worldY: 0 })
  const camRef = useRef({ x: WORLD_W / 2, y: WORLD_H / 2, zoom: 0.55 })
  const dragRef = useRef({ mode: 'none', lastX: 0, lastY: 0, entity: null, moved: false })
  const [soundEnabled, setSoundEnabled] = useState(false)

  const [pinnedHit, setPinnedHit] = useState(null)
  const [pinnedPos, setPinnedPos] = useState({ x: 0, y: 0 })
  const api = useAppApi()

  useEffect(() => { injectFonts() }, [])

  // Mutable layout (nodes can be dragged)
  const layoutRef = useRef(null)
  const layoutKey = `${models.length}-${workflows.length}-${data.length}`
  if (!layoutRef.current || layoutRef.current._key !== layoutKey) {
    layoutRef.current = { ...computeLayout(models, workflows, data), _key: layoutKey }
  }
  const { nodes, edges, frogs } = layoutRef.current

  // Render loop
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

      // Sound scheduling (low frequency — not every frame)
      if (tick % 180 === 0) { // ~every 3 seconds at 60fps
        Sound.dripSound()
      }
      if (tick % 300 === 0 && frogs.length > 0) { // ~every 5 seconds
        Sound.croakSound()
      }

      ctx.save()
      ctx.translate(width / 2, height / 2)
      ctx.scale(cam.zoom * (width / 800), cam.zoom * (height / 600))
      ctx.translate(-cam.x, -cam.y)

      drawWater(ctx, tick)
      edges.forEach(e => drawVine(ctx, e, tick, cam.zoom))

      runs.slice(0, 6).forEach((r, i) => {
        if (!edges.length) return
        const edge = edges[i % edges.length]
        const progress = ((tick * 0.0008 + i * 0.17) % 1)
        drawTurtle(ctx, edge, progress, r, tick)
      })

      const hoverHit = pinnedHit ? null : findHit(mouseRef.current.worldX, mouseRef.current.worldY, nodes, frogs)
      nodes.forEach(n => drawGator(ctx, n, tick, hoverHit?.entity === n || dragRef.current.entity === n, cam.zoom))
      frogs.forEach((f, i) => drawFrog(ctx, f, tick, i, hoverHit?.entity === f, cam.zoom))

      ctx.restore()
      drawLegend(ctx, cam.zoom, width)

      frameRef.current = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(frameRef.current); window.removeEventListener('resize', resize) }
  }, [models, workflows, data, runs, serve, nodes, edges, frogs, pinnedHit])

  // ── Coordinate conversion ──────────────────────────────────────────────

  const screenToWorld = useCallback((sx, sy) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const cam = camRef.current
    const dpr = window.devicePixelRatio || 1
    const w = canvas.width, h = canvas.height
    const scaleX = cam.zoom * (w / 800)
    const scaleY = cam.zoom * (h / 600)
    return { x: (sx * dpr - w / 2) / scaleX + cam.x, y: (sy * dpr - h / 2) / scaleY + cam.y }
  }, [])

  // ── Mouse handlers ─────────────────────────────────────────────────────

  const handleMouseMove = useCallback((e) => {
    const canvas = canvasRef.current; if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top
    const world = screenToWorld(sx, sy)
    mouseRef.current = { x: sx, y: sy, worldX: world.x, worldY: world.y }

    const drag = dragRef.current
    if (drag.mode === 'entity' && drag.entity) {
      // Move the gator
      const cam = camRef.current
      const dpr = window.devicePixelRatio || 1
      const w = canvas.width, h = canvas.height
      const scaleX = cam.zoom * (w / 800)
      const dx = (e.clientX - drag.lastX) * dpr / scaleX
      const dy = (e.clientY - drag.lastY) * dpr / (cam.zoom * (h / 600))
      drag.entity.x += dx
      drag.entity.y += dy
      drag.lastX = e.clientX; drag.lastY = e.clientY
      drag.moved = true
    } else if (drag.mode === 'pan') {
      const cam = camRef.current
      cam.x -= (e.clientX - drag.lastX) / (cam.zoom * 1.5)
      cam.y -= (e.clientY - drag.lastY) / (cam.zoom * 1.5)
      drag.lastX = e.clientX; drag.lastY = e.clientY
      drag.moved = true
    }
  }, [screenToWorld])

  const handleWheel = useCallback((e) => {
    e.preventDefault()
    camRef.current.zoom = Math.max(0.25, Math.min(2.5, camRef.current.zoom * (e.deltaY > 0 ? 0.9 : 1.1)))
  }, [])

  const handleMouseDown = useCallback((e) => {
    const rect = canvasRef.current?.getBoundingClientRect(); if (!rect) return
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top
    const world = screenToWorld(sx, sy)

    // Check if clicking on a gator or frog (entity drag)
    const hit = findHit(world.x, world.y, nodes, frogs)
    if (hit && (hit.type === 'model' || hit.type === 'frog')) {
      dragRef.current = { mode: 'entity', lastX: e.clientX, lastY: e.clientY, entity: hit.entity, moved: false }
    } else {
      dragRef.current = { mode: 'pan', lastX: e.clientX, lastY: e.clientY, entity: null, moved: false }
    }
  }, [nodes, frogs, screenToWorld])

  const handleMouseUp = useCallback((e) => {
    const drag = dragRef.current
    const wasDrag = drag.moved

    // If it was a click (not a drag), handle tooltip
    if (!wasDrag) {
      const rect = canvasRef.current?.getBoundingClientRect(); if (!rect) return
      const sx = e.clientX - rect.left, sy = e.clientY - rect.top
      const world = screenToWorld(sx, sy)
      const hit = findHit(world.x, world.y, nodes, frogs)
      if (hit) {
        setPinnedHit(hit); setPinnedPos({ x: sx, y: sy })
      } else {
        setPinnedHit(null)
      }
    }

    dragRef.current = { mode: 'none', lastX: 0, lastY: 0, entity: null, moved: false }
  }, [nodes, frogs, screenToWorld])

  const handleRun = useCallback(async (model, method) => {
    const res = await api.post('/apps/swamp-automation/api/model/run', { model, method })
    return res
  }, [api])

  const cursorStyle = dragRef.current.mode === 'entity' ? 'move'
    : dragRef.current.mode === 'pan' ? 'grabbing' : 'grab'

  return h('div', { style: { position: 'relative', width: '100%', height: 'calc(100vh - 160px)', minHeight: '500px' } },
    h('canvas', {
      ref: canvasRef,
      onMouseMove: handleMouseMove,
      onWheel: handleWheel,
      onMouseDown: handleMouseDown,
      onMouseUp: handleMouseUp,
      onMouseLeave: () => { dragRef.current = { mode: 'none', lastX: 0, lastY: 0, entity: null, moved: false } },
      style: { width: '100%', height: '100%', cursor: cursorStyle, display: 'block' }
    }),
    // Pinned tooltip overlay — stopPropagation on mousedown prevents canvas from stealing
    pinnedHit && h('div', {
      onMouseDown: (e) => e.stopPropagation(),
      onClick: (e) => e.stopPropagation(),
      style: { position: 'absolute', inset: 0, pointerEvents: 'none' },
    },
      h(Tooltip, {
        hit: pinnedHit,
        screenX: pinnedPos.x,
        screenY: pinnedPos.y,
        onRun: handleRun,
        onClose: () => setPinnedHit(null),
        api,
      }),
    ),
    // Sound toggle button (bottom-right)
    h('button', {
      onClick: () => {
        Sound.init()
        const next = !soundEnabled
        setSoundEnabled(next)
        Sound.setMuted(!next)
        if (next) Sound.startAmbient()
        else Sound.stopAmbient()
      },
      style: {
        position: 'absolute', bottom: '12px', right: '12px',
        background: 'rgba(0,0,0,0.8)', border: `1px solid ${soundEnabled ? T.green + '50' : T.border}`,
        color: soundEnabled ? T.green : T.dim,
        padding: '6px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px',
        fontSize: '9px', fontFamily: '"Chakra Petch", sans-serif', textTransform: 'uppercase', letterSpacing: '0.08em',
      },
    },
      h(soundEnabled ? Volume2 : VolumeX, { size: 12 }),
      soundEnabled ? 'on' : 'muted',
    ),
  )
}
