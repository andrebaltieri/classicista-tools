/**
 * Motor do metrônomo (Web Audio).
 *
 * Os cliques são agendados no relógio do AudioContext com um pouco de antecedência (técnica
 * "lookahead"): um relógio leve (Web Worker) acorda a cada 25 ms e agenda tudo o que cai nos
 * próximos 120 ms. Assim o tempo fica exato mesmo se a tela travar ou a aba sair de foco.
 * A parte visual (tempo aceso) é avisada quando o clique de fato soa, via requestAnimationFrame.
 */

const TICK_MS = 25
const AHEAD_S = 0.12
export const MIN_BPM = 30
export const MAX_BPM = 240

/** Pulsos por tempo de cada subdivisão. */
export const PULSES = { quarter: 1, eighth: 2, triplet: 3, sixteenth: 4 }

/**
 * Tempos com acento secundário (contados de 0), além do primeiro.
 * 6/8 é compasso composto: dois grupos de três colcheias, com apoio no 4º tempo.
 */
export const SECONDARY_ACCENTS = { '6/8': [3] }

const AudioContextClass = typeof window === 'undefined' ? undefined : (window.AudioContext ?? window.webkitAudioContext)

export const metronomeSupported = () => typeof AudioContextClass !== 'undefined'
export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined'

export const clampBpm = (bpm) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)))

/** Relógio: Worker quando possível; sem ele, setInterval na própria página. */
function createClock(onTick) {
  try {
    const worker = new Worker(new URL('./metronome-worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = onTick
    worker.postMessage({ interval: TICK_MS })
    return {
      start: () => worker.postMessage('start'),
      stop: () => worker.postMessage('stop'),
      dispose: () => worker.terminate(),
    }
  } catch {
    let id = null
    return {
      start: () => {
        clearInterval(id)
        id = setInterval(onTick, TICK_MS)
      },
      stop: () => clearInterval(id),
      dispose: () => clearInterval(id),
    }
  }
}

/* ===== Sons ===== */

/** Altura e volume de cada nível: acento (1º tempo), apoio secundário, tempo, subdivisão. */
const LEVELS = {
  click: { accent: [2000, 0.9], strong: [1600, 0.75], beat: [1250, 0.6], sub: [900, 0.28] },
  wood: { accent: [1250, 1], strong: [1050, 0.85], beat: [880, 0.7], sub: [700, 0.35] },
}

function playClick(ctx, out, time, level) {
  const [freq, peak] = LEVELS.click[level]
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(freq, time)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.001)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035)
  osc.connect(gain).connect(out)
  osc.start(time)
  osc.stop(time + 0.05)
}

function noiseBuffer(ctx) {
  const length = Math.floor(ctx.sampleRate * 0.02)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

/** Bloco de madeira: tom curto que cai um pouco de altura + ataque de ruído filtrado. */
function playWood(ctx, out, time, level, noise) {
  const [freq, peak] = LEVELS.wood[level]
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq * 1.15, time)
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.02)
  gain.gain.setValueAtTime(0.0001, time)
  gain.gain.linearRampToValueAtTime(peak, time + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09)
  osc.connect(gain).connect(out)
  osc.start(time)
  osc.stop(time + 0.1)

  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq * 2.5
  filter.Q.value = 3
  const ngain = ctx.createGain()
  ngain.gain.setValueAtTime(peak * 0.5, time)
  ngain.gain.exponentialRampToValueAtTime(0.0001, time + 0.015)
  src.connect(filter).connect(ngain).connect(out)
  src.start(time)
  src.stop(time + 0.02)
}

/**
 * Cria um metrônomo. O AudioContext só nasce no primeiro `start()`, que precisa vir de um gesto
 * do usuário (clique ou tecla), senão o navegador não deixa tocar.
 *
 * @param {object} callbacks
 * @param {(beat: { beat: number, bar: number }) => void} [callbacks.onBeat]  quando cada tempo soa (beat 1…N)
 * @param {(bpm: number) => void} [callbacks.onTempo]  quando a subida gradual muda o andamento
 * @param {() => void} [callbacks.onRampDone]  quando a subida gradual chega ao andamento final
 */
export function createMetronome({ onBeat, onTempo, onRampDone } = {}) {
  const opts = {
    bpm: 72,
    beats: 4,
    secondary: [],
    subdivision: 'quarter',
    accent: true,
    sound: 'click',
    lang: 'pt-BR',
    /** @type {{ step: number, every: number, target: number } | null} */
    ramp: null,
  }
  let ctx = null
  let master = null
  /** Saída da sessão atual: desligada ao parar, corta o que já estava agendado. */
  let out = null
  let noise = null
  let playing = false
  let nextTime = 0
  let beat = 0
  let pulse = 0
  let bar = 0
  let barsSinceStep = 0
  let queue = []
  let frame = 0
  const speechTimers = new Set()

  const advanceBar = () => {
    bar++
    const ramp = opts.ramp
    if (!ramp) return
    barsSinceStep++
    if (barsSinceStep < ramp.every) return
    barsSinceStep = 0
    const bpm = Math.min(ramp.target, clampBpm(opts.bpm + ramp.step))
    if (bpm !== opts.bpm) {
      opts.bpm = bpm
      onTempo?.(bpm)
    }
    if (bpm >= ramp.target) {
      opts.ramp = null
      onRampDone?.()
    }
  }

  const speak = (time, number, level) => {
    const delay = Math.max(0, (time - ctx.currentTime) * 1000)
    const id = setTimeout(() => {
      speechTimers.delete(id)
      if (!playing) return
      const synth = window.speechSynthesis
      synth.cancel()
      const utterance = new window.SpeechSynthesisUtterance(String(number))
      utterance.lang = opts.lang
      utterance.rate = Math.min(3, Math.max(1.2, opts.bpm / 60))
      utterance.volume = level === 'accent' ? 1 : 0.8
      synth.speak(utterance)
    }, delay)
    speechTimers.add(id)
  }

  const playPulse = (time, beatIndex, pulseIndex) => {
    let level = 'sub'
    if (pulseIndex === 0) {
      if (beatIndex === 0 && opts.accent) level = 'accent'
      else if (opts.accent && opts.secondary.includes(beatIndex)) level = 'strong'
      else level = 'beat'
    }
    if (opts.sound === 'voice' && voiceSupported()) {
      if (pulseIndex === 0) speak(time, beatIndex + 1, level)
      else playWood(ctx, out, time, 'sub', noise)
    } else if (opts.sound === 'wood') {
      playWood(ctx, out, time, level, noise)
    } else {
      playClick(ctx, out, time, level)
    }
  }

  const schedule = () => {
    if (!playing) return
    const pulses = PULSES[opts.subdivision] ?? 1
    while (nextTime < ctx.currentTime + AHEAD_S) {
      // Ajustes mudados no meio: não deixa o tempo/pulso passar do novo limite.
      if (pulse >= pulses) {
        pulse = 0
        beat++
      }
      if (beat >= opts.beats) {
        beat = 0
        advanceBar()
      }
      playPulse(nextTime, beat, pulse)
      if (pulse === 0) queue.push({ time: nextTime, beat: beat + 1, bar })
      nextTime += 60 / opts.bpm / (PULSES[opts.subdivision] ?? 1)
      pulse++
    }
  }

  const clock = createClock(schedule)

  const draw = () => {
    if (!playing) return
    frame = requestAnimationFrame(draw)
    const latency = ctx.outputLatency || ctx.baseLatency || 0
    const now = ctx.currentTime - latency
    let current = null
    while (queue.length && queue[0].time <= now) current = queue.shift()
    if (current) onBeat?.({ beat: current.beat, bar: current.bar })
  }

  const update = (next = {}) => {
    const rampTurnedOn = next.ramp && !opts.ramp
    Object.assign(opts, next)
    if ('bpm' in next) opts.bpm = clampBpm(next.bpm)
    if (rampTurnedOn) barsSinceStep = 0
    if (opts.ramp && opts.bpm >= opts.ramp.target) {
      opts.ramp = null
      onRampDone?.()
    }
  }

  return {
    get playing() {
      return playing
    },
    update,
    start(next) {
      if (next) update(next)
      if (playing || !metronomeSupported()) return
      if (!ctx) {
        ctx = new AudioContextClass({ latencyHint: 'interactive' })
        master = ctx.createGain()
        master.gain.value = 0.8
        master.connect(ctx.destination)
        noise = noiseBuffer(ctx)
      }
      out = ctx.createGain()
      out.connect(master)
      ctx.resume().catch(() => {})
      playing = true
      beat = 0
      pulse = 0
      bar = 0
      barsSinceStep = 0
      queue = []
      nextTime = ctx.currentTime + 0.06
      schedule()
      clock.start()
      frame = requestAnimationFrame(draw)
    },
    stop() {
      if (!playing) return
      playing = false
      clock.stop()
      cancelAnimationFrame(frame)
      queue = []
      speechTimers.forEach(clearTimeout)
      speechTimers.clear()
      if (voiceSupported()) window.speechSynthesis.cancel()
      // Corta o que já estava agendado e libera o áudio do aparelho.
      out?.disconnect()
      out = null
      ctx?.suspend().catch(() => {})
    },
    dispose() {
      this.stop()
      clock.dispose()
      ctx?.close().catch(() => {})
      ctx = null
    },
  }
}

/* ===== Ajustes salvos neste dispositivo ===== */

const STORAGE_KEY = 'classicista-tools:metronome'

export const DEFAULT_METRONOME = {
  bpm: 72,
  meter: '3/4',
  subdivision: 'quarter',
  accent: true,
  sound: 'click',
  ramp: { step: 4, every: 8, target: 96 },
}

/** Últimos ajustes do metrônomo (andamento, compasso…), ou null se nunca foi usado aqui. */
export function readMetronomeSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (!saved || typeof saved !== 'object') return null
    return { ...DEFAULT_METRONOME, ...saved, bpm: clampBpm(Number(saved.bpm) || DEFAULT_METRONOME.bpm) }
  } catch {
    return null
  }
}

export function writeMetronomeSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage indisponível: os ajustes valem só nesta visita.
  }
}
