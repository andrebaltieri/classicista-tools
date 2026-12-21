/**
 * Sintetizador simples para ouvir notas e escalas (Web Audio).
 * Som de corda dedilhada: algumas parciais com ataque rápido e queda exponencial, num filtro
 * passa-baixa que fecha com o tempo (o brilho do ataque some como numa corda de nylon).
 */
import { midiToFrequency } from './music.js'

const AudioContextClass = typeof window === 'undefined' ? undefined : (window.AudioContext ?? window.webkitAudioContext)

export const synthSupported = () => typeof AudioContextClass !== 'undefined'

let shared = null

/** AudioContext único da página, criado no primeiro toque (os navegadores exigem um gesto do usuário). */
function context() {
  if (!shared) {
    shared = new AudioContextClass()
    const out = shared.createGain()
    out.gain.value = 0.5
    out.connect(shared.destination)
    shared.out = out
  }
  if (shared.state === 'suspended') shared.resume()
  return shared
}

const PARTIALS = [
  [1, 1],
  [2, 0.45],
  [3, 0.22],
  [4, 0.1],
]

/** Timbres disponíveis: corda de nylon dedilhada, piano e onda pura (senoide). */
export const TIMBRES = ['guitar', 'piano', 'sine']

const PIANO_PARTIALS = [
  [1, 1],
  [2, 0.55],
  [3, 0.3],
  [4, 0.18],
  [5, 0.1],
  [6, 0.06],
]

/** Piano: martelo (ataque seco), queda rápida até um patamar e depois decaimento longo; parciais levemente desafinadas. */
function hammer(ctx, freq, time, length, destination) {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(freq * 12, 12000), time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 3, 400), time + length)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, time)
  env.gain.linearRampToValueAtTime(0.55, time + 0.003)
  env.gain.exponentialRampToValueAtTime(0.25, time + 0.12)
  env.gain.exponentialRampToValueAtTime(0.0001, time + length)
  filter.connect(env).connect(destination)
  return PIANO_PARTIALS.map(([ratio, amp], i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * ratio * (1 + i * 0.0004), time)
    gain.gain.value = amp / ratio
    osc.connect(gain).connect(filter)
    osc.start(time)
    osc.stop(time + length + 0.05)
    return osc
  })
}

/** Onda pura: senoide com ataque e soltura suaves (sem clique). */
function sine(ctx, freq, time, length, destination) {
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, time)
  env.gain.linearRampToValueAtTime(0.45, time + 0.02)
  env.gain.setValueAtTime(0.45, time + Math.max(0.03, length * 0.6))
  env.gain.exponentialRampToValueAtTime(0.0001, time + length)
  env.connect(destination)
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, time)
  osc.connect(env)
  osc.start(time)
  osc.stop(time + length + 0.05)
  return [osc]
}

/** Agenda uma nota no timbre pedido (dedilhada por padrão). Devolve os osciladores, para poder interromper. */
function pluck(ctx, midi, time, length, destination = ctx.out, timbre = 'guitar') {
  const freq = midiToFrequency(midi)
  if (timbre === 'piano') return hammer(ctx, freq, time, length, destination)
  if (timbre === 'sine') return sine(ctx, freq, time, length, destination)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(Math.min(freq * 8, 9000), time)
  filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.5, 200), time + length)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, time)
  env.gain.linearRampToValueAtTime(0.6, time + 0.006)
  env.gain.exponentialRampToValueAtTime(0.0001, time + length)
  filter.connect(env).connect(destination)
  return PARTIALS.map(([ratio, amp]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = ratio === 1 ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(freq * ratio, time)
    gain.gain.value = amp / ratio
    osc.connect(gain).connect(filter)
    osc.start(time)
    osc.stop(time + length + 0.05)
    return osc
  })
}

function stopAll(ctx, oscillators) {
  const now = ctx.currentTime
  oscillators.forEach((osc) => {
    try {
      osc.stop(now)
    } catch {
      /* já parado */
    }
  })
}

/**
 * Toca notas em momentos livres (treino de ouvido: nota de referência, acorde, escala, “ouvir os dois”).
 * `onEnd()` é chamado em `end` segundos depois do início (não é chamado em stop()).
 * @param {Array<{ midi: number, at: number, length: number }>} notes  `at` em segundos a partir do início
 * @param {{ timbre?: 'guitar'|'piano'|'sine', end?: number, onEnd?: () => void }} [options]
 *        end: quando o som “acabou” para quem ouve (padrão: última nota + até 0,8 s)
 * @returns {() => void} stop: interrompe na hora
 */
export function playNotes(notes, { timbre = 'guitar', end, onEnd } = {}) {
  const ctx = context()
  const start = ctx.currentTime + 0.05
  const oscillators = notes.flatMap((n) => pluck(ctx, n.midi, start + n.at, n.length, ctx.out, timbre))
  const done = end ?? Math.max(0, ...notes.map((n) => n.at + Math.min(n.length, 0.8)))
  const timer = setTimeout(() => onEnd?.(), (0.05 + done) * 1000)
  return () => {
    clearTimeout(timer)
    stopAll(ctx, oscillators)
  }
}

/**
 * Toca uma sequência de alturas MIDI, uma a cada `interval` segundos.
 * `onNote(i)` é chamado quando a nota i de fato soa; `onEnd()` ao terminar (não é chamado em stop()).
 * @returns {() => void} stop: interrompe na hora
 */
export function playSequence(midis, { interval = 0.4, onNote, onEnd } = {}) {
  const ctx = context()
  const start = ctx.currentTime + 0.05
  const oscillators = midis.flatMap((m, i) => pluck(ctx, m, start + i * interval, i === midis.length - 1 ? 1.6 : interval * 2.5))
  const timers = midis.map((_, i) => setTimeout(() => onNote?.(i), (0.05 + i * interval) * 1000))
  timers.push(setTimeout(() => onEnd?.(), (0.05 + midis.length * interval) * 1000))
  return () => {
    timers.forEach(clearTimeout)
    const now = ctx.currentTime
    oscillators.forEach((osc) => {
      try {
        osc.stop(now)
      } catch {
        /* já parado */
      }
    })
  }
}

/**
 * Toca um acorde dedilhado de uma vez (como um rasgueado para baixo, da grave para a aguda).
 * `onEnd()` ao terminar (não é chamado em stop()).
 * @param {number[]} midis  alturas da grave para a aguda
 * @param {{ spread?: number, length?: number, onEnd?: () => void }} [options]
 *        spread: segundos entre uma corda e a seguinte; length: duração de cada nota
 * @returns {() => void} stop: interrompe na hora
 */
export function playChord(midis, { spread = 0.04, length = 2.4, onEnd } = {}) {
  const ctx = context()
  const start = ctx.currentTime + 0.05
  const oscillators = midis.flatMap((m, i) => pluck(ctx, m, start + i * spread, length))
  const timer = setTimeout(() => onEnd?.(), (0.05 + (midis.length - 1) * spread + length) * 1000)
  return () => {
    clearTimeout(timer)
    const now = ctx.currentTime
    oscillators.forEach((osc) => {
      try {
        osc.stop(now)
      } catch {
        /* já parado */
      }
    })
  }
}

/* ---------- Agendamento (reprodução da partitura no editor) ---------- */

/** Relógio do áudio, em segundos (cria o AudioContext no primeiro uso). */
export const audioTime = () => context().currentTime

/** Agenda uma nota dedilhada no tempo `time` (relógio do áudio). Devolve os nós, para stopNodes. */
export function scheduleNote(midi, time, length, channel) {
  const ctx = context()
  return pluck(ctx, midi, time, length, channel?.input ?? ctx.out)
}

/** Agenda um clique de metrônomo (mais agudo no tempo forte). */
export function scheduleClick(time, accent = false, channel) {
  const ctx = context()
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(accent ? 1760 : 1320, time)
  env.gain.setValueAtTime(0.0001, time)
  env.gain.linearRampToValueAtTime(accent ? 0.35 : 0.22, time + 0.002)
  env.gain.exponentialRampToValueAtTime(0.0001, time + 0.05)
  osc.connect(env).connect(channel?.input ?? ctx.out)
  osc.start(time)
  osc.stop(time + 0.06)
  return [osc]
}

/** Interrompe na hora nós agendados por scheduleNote/scheduleClick. */
export function stopNodes(nodes) {
  const now = context().currentTime
  for (const osc of nodes) {
    try {
      osc.stop(now)
    } catch {
      /* já parado */
    }
  }
}
