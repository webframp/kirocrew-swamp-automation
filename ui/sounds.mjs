// ══════════════════════════════════════════════════════════════════════════════
// SOUND PALETTE — Web Audio synthesized swamp ambience + event sounds
// Muted by default. Call init() on user gesture to unlock AudioContext.
// ══════════════════════════════════════════════════════════════════════════════

let ctx = null
let masterGain = null
let muted = true
let initialized = false

export function init() {
  if (initialized) return
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    masterGain = ctx.createGain()
    masterGain.gain.value = 0 // start muted
    masterGain.connect(ctx.destination)
    initialized = true
  } catch {
    // Web Audio not available
  }
}

export function setMuted(m) {
  muted = m
  if (masterGain) {
    masterGain.gain.setTargetAtTime(m ? 0 : 0.3, ctx.currentTime, 0.1)
  }
}

export function isMuted() { return muted }
export function isInitialized() { return initialized }

// ── Utility ──────────────────────────────────────────────────────────────────

function osc(type, freq, duration, volume = 0.1, detune = 0) {
  if (!ctx || muted) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  o.detune.value = detune
  g.gain.value = volume
  g.gain.setTargetAtTime(0, ctx.currentTime + duration * 0.7, duration * 0.2)
  o.connect(g)
  g.connect(masterGain)
  o.start()
  o.stop(ctx.currentTime + duration)
}

function noise(duration, volume = 0.02) {
  if (!ctx || muted) return
  const bufSize = ctx.sampleRate * duration
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * volume
  const src = ctx.createBufferSource()
  src.buffer = buf
  const g = ctx.createGain()
  g.gain.value = 1
  g.gain.setTargetAtTime(0, ctx.currentTime + duration * 0.5, duration * 0.3)
  const filt = ctx.createBiquadFilter()
  filt.type = 'lowpass'
  filt.frequency.value = 400
  src.connect(filt)
  filt.connect(g)
  g.connect(masterGain)
  src.start()
}

// ── Ambient drone (continuous low hum when unmuted) ──────────────────────────

let droneOsc = null
let droneGain = null

export function startAmbient() {
  if (!ctx || droneOsc) return
  droneOsc = ctx.createOscillator()
  droneGain = ctx.createGain()
  droneOsc.type = 'sine'
  droneOsc.frequency.value = 55 // low A
  droneGain.gain.value = 0.02
  // Add subtle LFO modulation
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.frequency.value = 0.15
  lfoGain.gain.value = 3
  lfo.connect(lfoGain)
  lfoGain.connect(droneOsc.frequency)
  lfo.start()
  droneOsc.connect(droneGain)
  droneGain.connect(masterGain)
  droneOsc.start()
}

export function stopAmbient() {
  if (droneOsc) {
    droneOsc.stop()
    droneOsc = null
    droneGain = null
  }
}

// ── Event sounds ─────────────────────────────────────────────────────────────

/** Frog croak — short resonant chirp */
export function croakSound() {
  osc('square', 180, 0.08, 0.06)
  setTimeout(() => osc('square', 160, 0.06, 0.04), 90)
}

/** Gator rumble — low growl when method triggers */
export function rumbleSound() {
  osc('sawtooth', 60, 0.3, 0.05)
  osc('sine', 45, 0.4, 0.04, -10)
  noise(0.2, 0.01)
}

/** Water drip — random ambient punctuation */
export function dripSound() {
  osc('sine', 800 + Math.random() * 400, 0.05, 0.03)
  setTimeout(() => osc('sine', 600 + Math.random() * 200, 0.03, 0.02), 60)
}

/** Vine chime — soft tone when flow completes */
export function chimeSound() {
  osc('sine', 520, 0.15, 0.04)
  osc('sine', 780, 0.12, 0.03)
}

/** Firefly tick — barely audible high click */
export function tickSound() {
  osc('sine', 2000 + Math.random() * 1000, 0.02, 0.015)
}

/** Success tone — method completed */
export function successSound() {
  osc('sine', 440, 0.1, 0.05)
  setTimeout(() => osc('sine', 660, 0.15, 0.05), 100)
}

/** Error tone — method failed */
export function errorSound() {
  osc('sawtooth', 200, 0.15, 0.04)
  setTimeout(() => osc('sawtooth', 150, 0.2, 0.03), 120)
}
