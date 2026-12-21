/**
 * Utilitários de altura, pauta e braço usados pelos componentes de notação.
 * Alturas são escritas em notação científica com nomes em inglês: "C4", "F#5", "Bb3".
 * No violão a partitura é escrita uma oitava acima do som real (clave de sol com 8):
 * os componentes de pauta recebem sempre a altura ESCRITA.
 */
import { SMUFL } from './smufl.js'

const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const ALTER_BY_SIGN = { '#': 1, '♯': 1, x: 2, '𝄪': 2, b: -1, '♭': -1, bb: -2, '𝄫': -2, n: 0, '♮': 0 }

/**
 * Lê uma altura. Aceita string ("F#4") ou objeto ({ step, octave, alter }).
 * @returns {{ step: string, octave: number, alter: number|null }}
 *          alter null = sem acidente escrito; 0 = bequadro explícito
 */
export function parsePitch(pitch) {
  if (typeof pitch === 'object' && pitch) return { alter: null, ...pitch }
  const m = /^([A-Ga-g])(bb|x|#|b|n|♯|♭|♮|𝄪|𝄫)?(-?\d)$/u.exec(String(pitch).trim())
  if (!m) throw new Error(`Altura inválida: ${pitch}`)
  return { step: m[1].toUpperCase(), alter: m[2] != null ? ALTER_BY_SIGN[m[2]] : null, octave: Number(m[3]) }
}

/** Índice diatônico (C0 = 0, D0 = 1 … C4 = 28). */
export function diatonicIndex(pitch) {
  const p = parsePitch(pitch)
  return p.octave * 7 + STEPS.indexOf(p.step)
}

/** Índice diatônico da linha de baixo da pauta de sol (Mi4). */
export const TREBLE_BOTTOM_INDEX = diatonicIndex('E4')

/**
 * Posição vertical de uma altura na pauta de sol.
 * @param {string|object} pitch altura escrita
 * @param {number} bottomLineY y da 5ª linha (a de baixo)
 * @param {number} [halfSpace=5] distância entre linha e espaço vizinhos
 */
export function staffY(pitch, bottomLineY, halfSpace = 5) {
  return bottomLineY - (diatonicIndex(pitch) - TREBLE_BOTTOM_INDEX) * halfSpace
}

/**
 * Linhas suplementares de uma ou mais alturas, em deslocamento de meio-espaço
 * relativo à linha de baixo (negativo = abaixo). Ex.: Dó4 → [-2].
 */
export function ledgerSteps(pitches) {
  const idx = pitches.map((p) => diatonicIndex(p) - TREBLE_BOTTOM_INDEX)
  const min = Math.min(...idx)
  const max = Math.max(...idx)
  const out = []
  for (let s = -2; s >= min; s -= 2) out.push(s)
  for (let s = 10; s <= max; s += 2) out.push(s)
  return out
}

/** Glifo SMuFL do acidente (1 sustenido, -1 bemol, 0 bequadro, ±2 dobrado). */
export function accidentalFor(alter) {
  switch (alter) {
    case 1: return SMUFL.sharp
    case -1: return SMUFL.flat
    case 0: return SMUFL.natural
    case 2: return SMUFL.doubleSharp
    case -2: return SMUFL.doubleFlat
    default: return null
  }
}

const ROMAN = [
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
]

/** Algarismo romano (posição no braço: 5 → "V", 12 → "XII"). */
export function toRoman(n) {
  let rest = n
  let out = ''
  for (const [value, sym] of ROMAN) {
    while (rest >= value) {
      out += sym
      rest -= value
    }
  }
  return out
}

/** Glifos das subdivisões do metrônomo. */
export const SUBDIVISION_GLYPHS = {
  quarter: SMUFL.noteQuarterUp,
  eighth: SMUFL.noteEighthUp,
  triplet: SMUFL.noteEighthUp,
  sixteenth: SMUFL.note16thUp,
}

/** Casas com marcação no braço do violão. */
export const FRET_INLAYS = [3, 5, 7, 9, 12, 15, 17, 19, 21]

const SEMITONE_OF_STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** Número MIDI de uma altura ("A4" → 69, "E2" → 40). */
export function midiOf(pitch) {
  const p = parsePitch(pitch)
  return (p.octave + 1) * 12 + SEMITONE_OF_STEP[p.step] + (p.alter ?? 0)
}

/** Frequência (Hz) de um número MIDI com o Lá4 de referência dado (440 Hz por padrão). */
export function midiToFrequency(midi, reference = 440) {
  return reference * 2 ** ((midi - 69) / 12)
}

/** Distância em cents entre duas frequências (positivo = `frequency` acima de `target`). */
export function centsBetween(frequency, target) {
  return 1200 * Math.log2(frequency / target)
}
