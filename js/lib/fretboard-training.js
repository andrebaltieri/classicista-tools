/**
 * Mapa do braço, sem texto: níveis, ajustes salvos, sorteio das rodadas e correção.
 * Posições são { string, fret } (corda 1 = Mi agudo; casa 0 = corda solta) na afinação padrão.
 * A nota pedida é uma classe de altura 0–11 (0 = Dó) soletrada em { letter, alter } (letra 0 = Dó),
 * como em theory.js; os nomes no idioma da interface saem de noteNames (note-names.js).
 */
import { LETTER_STEPS } from '../data/theory.js'
import { NATURAL_PCS, ROUND_COUNTS } from './ear-training.js'

/** Tempo para marcar (s; null = sem limite). */
export const FRETBOARD_LEVELS = {
  beginner: { level: 1, seconds: null },
  intermediate: { level: 2, seconds: 8 },
  advanced: { level: 3, seconds: 5 },
  master: { level: 4, seconds: 3 },
}
export const FRETBOARD_LEVEL_IDS = Object.keys(FRETBOARD_LEVELS)

/** Extensões do treino: até que casa vale (da corda solta). */
export const FRETBOARD_RANGES = ['5', '9', '12']

/** Casas desenhadas no braço. */
export const FRETBOARD_FRETS = 12

/** Cordas soltas na afinação padrão, da 1ª à 6ª (MIDI das alturas que soam: Mi4 … Mi2). */
export const STRING_MIDIS = [64, 59, 55, 50, 45, 40]
/** As mesmas cordas soletradas (Mi Si Sol Ré Lá Mi). */
export const STRING_NOTES = [2, 6, 4, 1, 5, 2].map((letter) => ({ letter, alter: 0 }))
export const STRING_NUMBERS = [1, 2, 3, 4, 5, 6]

export const DEFAULT_FRETBOARD_SETTINGS = {
  level: 'beginner',
  rounds: 10,
  range: '5',
  notes: 'naturals',
  strings: STRING_NUMBERS,
  sayString: true,
  showNames: true,
  showStaff: true,
}

const STORAGE_KEY = 'classicista-tools:fretboard'

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback)

/** Confere um objeto salvo campo a campo (valores desconhecidos voltam ao padrão). */
function sanitize(saved) {
  const d = DEFAULT_FRETBOARD_SETTINGS
  const s = saved && typeof saved === 'object' ? saved : {}
  const strings = Array.isArray(s.strings) ? STRING_NUMBERS.filter((n) => s.strings.includes(n)) : []
  return {
    level: oneOf(s.level, FRETBOARD_LEVEL_IDS, d.level),
    rounds: oneOf(Number(s.rounds), ROUND_COUNTS, d.rounds),
    range: oneOf(String(s.range), FRETBOARD_RANGES, d.range),
    notes: oneOf(s.notes, ['naturals', 'all'], d.notes),
    strings: strings.length ? strings : d.strings,
    sayString: bool(s.sayString, d.sayString),
    showNames: bool(s.showNames, d.showNames),
    showStaff: bool(s.showStaff, d.showStaff),
    best: Math.max(0, Math.floor(Number(s.best) || 0)),
  }
}

/** Ajustes e recorde salvos no aparelho (localStorage `classicista-tools:fretboard`); sem nada salvo, os padrões. */
export function readFretboardSettings() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)))
  } catch {
    return sanitize(null)
  }
}

export function writeFretboardSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage indisponível: os ajustes valem só nesta visita.
  }
}

/** Maior sequência de acertos já feita (0 se nunca treinou). */
export function fretboardRecord() {
  return readFretboardSettings().best
}

/* ---------- Notas ---------- */

/** Altura que soa numa posição (MIDI). */
export const positionMidi = ({ string, fret }) => STRING_MIDIS[string - 1] + fret

/** Classe de altura (0–11) de uma posição. */
export const positionPc = (pos) => positionMidi(pos) % 12

/** Soletra uma classe de altura: natural, ou alterada com sustenido (padrão) ou bemol. */
export function spellPc(pc, flat = false) {
  const letter = NATURAL_PCS.indexOf(pc)
  if (letter >= 0) return { letter, alter: 0 }
  return flat ? { letter: NATURAL_PCS.indexOf(pc + 1), alter: -1 } : { letter: NATURAL_PCS.indexOf(pc - 1), alter: 1 }
}

/** Altura ESCRITA para a pauta (o violão soa uma oitava abaixo): "G4", "Bb3". */
export function writtenPitch(midi, { letter, alter }) {
  const written = midi + 12
  const octave = Math.floor((written - alter) / 12) - 1
  return LETTER_STEPS[letter] + (alter > 0 ? '#' : alter < 0 ? 'b' : '') + octave
}

export const samePosition = (a, b) => a != null && b != null && a.string === b.string && a.fret === b.fret

/* ---------- Sorteio ---------- */

const randomInt = (n) => Math.floor(Math.random() * n)
const pick = (list) => list[randomInt(list.length)]

/** Casas que valem nesta rodada: cordas marcadas, da solta à última casa da extensão. */
export function activePositions(strings, range) {
  const max = Number(range)
  const out = []
  for (const string of strings) for (let fret = 0; fret <= max; fret++) out.push({ string, fret })
  return out
}

/**
 * Rodada: uma nota (só naturais, se pedido) que exista nas casas ativas, sem repetir a anterior,
 * e uma posição dela (de preferência em outra corda que a anterior). Notas alteradas saem com
 * sustenido ou bemol, sorteado.
 *
 * Respostas certas: com a pauta, só a mesma altura (a oitava escrita); sem ela, qualquer casa com
 * a mesma nota. Com “dizer a corda”, só na corda pedida.
 *
 * @returns {{ pc: number, note: { letter: number, alter: number }, target: { string: number, fret: number },
 *            pitch: string, answers: Array<{ string: number, fret: number }> }}
 */
export function makeFretboardRound(settings, previous) {
  const positions = activePositions(settings.strings, settings.range)
  const allowed = settings.notes === 'naturals' ? NATURAL_PCS : Array.from({ length: 12 }, (_, i) => i)
  const present = allowed.filter((pc) => positions.some((p) => positionPc(p) === pc))
  const pcs = present.length > 1 && previous ? present.filter((pc) => pc !== previous.pc) : present
  const pc = pick(pcs)

  const options = positions.filter((p) => positionPc(p) === pc)
  const elsewhere = previous ? options.filter((p) => p.string !== previous.target.string) : options
  const target = pick(elsewhere.length ? elsewhere : options)

  const note = spellPc(pc, Math.random() < 0.5)
  const midi = positionMidi(target)
  const answers = positions.filter(
    (p) => (settings.showStaff ? positionMidi(p) === midi : positionPc(p) === pc) && (!settings.sayString || p.string === target.string),
  )
  return { pc, note, target, pitch: writtenPitch(midi, note), answers }
}

/** A casa marcada é uma das certas? */
export const isFretboardCorrect = (round, picked) => round.answers.some((a) => samePosition(a, picked))
