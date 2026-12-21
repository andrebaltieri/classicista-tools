/**
 * Treino de ouvido, sem texto: níveis, ajustes salvos, sorteio das rodadas (nota,
 * acorde, escala) e as notas que cada rodada toca (para playNotes de synth.js).
 * Notas e tônicas são classes de altura 0–11 (0 = Dó); a soletração para exibir sai de `roots`
 * (theory.js), na mesma ordem. Tipos de acorde e de escala usam os ids dos dicionários
 * (chords.js, scales.js), que também dão os nomes nas mensagens.
 */
import { chordTypeById } from '../data/chords.js'
import { scaleTypeById } from '../data/scales.js'
import { TIMBRES } from './synth.js'

export const EAR_MODES = ['note', 'chord', 'scale']

/** Tempo para responder (s; null = sem limite) e se pode ouvir de novo antes de responder. */
export const EAR_LEVELS = {
  beginner: { level: 1, seconds: null, replay: true },
  intermediate: { level: 2, seconds: 10, replay: true },
  advanced: { level: 3, seconds: 5, replay: true },
  master: { level: 4, seconds: 2, replay: false },
}
export const EAR_LEVEL_IDS = Object.keys(EAR_LEVELS)
export const ROUND_COUNTS = [10, 20, 50]

/** Extensões do treino de notas, em MIDI (alturas que soam). Braço inteiro: Mi2 (corda solta) a Mi5 (casa 12). */
export const NOTE_RANGES = {
  octave: [60, 71],
  'two-octaves': [48, 71],
  neck: [40, 76],
}

/** Grupos de tipos nas caixas de seleção (títulos em `tools.ear.chordGroups` / `tools.scales.groups`). */
export const EAR_CHORD_GROUPS = [
  { id: 'triads', types: ['major', 'minor', 'diminished', 'augmented', 'sus2', 'sus4'] },
  { id: 'sevenths', types: ['dominant-7', 'major-7', 'minor-7', 'half-diminished'] },
]
export const EAR_SCALE_GROUPS = [
  { id: 'major-minor', types: ['major', 'natural-minor', 'harmonic-minor', 'melodic-minor'] },
  { id: 'pentatonic', types: ['major-pentatonic', 'minor-pentatonic'] },
  { id: 'modes', types: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'] },
]
const ALL_CHORD_TYPES = EAR_CHORD_GROUPS.flatMap((g) => g.types)
const ALL_SCALE_TYPES = EAR_SCALE_GROUPS.flatMap((g) => g.types)

/** Classes de altura das notas naturais (Dó Ré Mi Fá Sol Lá Si). */
export const NATURAL_PCS = [0, 2, 4, 5, 7, 9, 11]

export const DEFAULT_EAR_SETTINGS = {
  note: { level: 'beginner', rounds: 10, notes: 'all', range: 'neck', timbre: 'guitar', reference: false },
  chord: {
    level: 'beginner',
    rounds: 10,
    types: ['major', 'minor', 'dominant-7', 'major-7', 'minor-7'],
    voicing: 'together',
    answer: 'type',
    timbre: 'guitar',
  },
  scale: {
    level: 'beginner',
    rounds: 10,
    types: ['major', 'natural-minor', 'harmonic-minor', 'melodic-minor'],
    direction: 'up',
    timbre: 'guitar',
    tonic: true,
  },
}

const STORAGE_KEY = 'classicista-tools:ear'

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
const typeList = (value, allowed, fallback) => {
  const list = Array.isArray(value) ? allowed.filter((v) => value.includes(v)) : []
  return list.length >= 2 ? list : fallback
}

/** Confere um objeto salvo campo a campo (valores desconhecidos voltam ao padrão). */
function sanitize(saved) {
  const d = DEFAULT_EAR_SETTINGS
  const s = saved && typeof saved === 'object' ? saved : {}
  const common = (m, base) => ({
    level: oneOf(m.level, EAR_LEVEL_IDS, base.level),
    rounds: oneOf(Number(m.rounds), ROUND_COUNTS, base.rounds),
    timbre: oneOf(m.timbre, TIMBRES, base.timbre),
  })
  const n = s.note ?? {}
  const c = s.chord ?? {}
  const sc = s.scale ?? {}
  const best = s.best ?? {}
  return {
    note: {
      ...common(n, d.note),
      notes: oneOf(n.notes, ['naturals', 'all'], d.note.notes),
      range: oneOf(n.range, Object.keys(NOTE_RANGES), d.note.range),
      reference: typeof n.reference === 'boolean' ? n.reference : d.note.reference,
    },
    chord: {
      ...common(c, d.chord),
      types: typeList(c.types, ALL_CHORD_TYPES, d.chord.types),
      voicing: oneOf(c.voicing, ['together', 'arpeggio', 'alternate'], d.chord.voicing),
      answer: oneOf(c.answer, ['type', 'root'], d.chord.answer),
    },
    scale: {
      ...common(sc, d.scale),
      types: typeList(sc.types, ALL_SCALE_TYPES, d.scale.types),
      direction: oneOf(sc.direction, ['up', 'down', 'both'], d.scale.direction),
      tonic: typeof sc.tonic === 'boolean' ? sc.tonic : d.scale.tonic,
    },
    best: Object.fromEntries(EAR_MODES.map((m) => [m, Math.max(0, Math.floor(Number(best[m]) || 0))])),
  }
}

/** Ajustes e recordes salvos no aparelho (localStorage `classicista-tools:ear`); sem nada salvo, os padrões. */
export function readEarSettings() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)))
  } catch {
    return sanitize(null)
  }
}

export function writeEarSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage indisponível: os ajustes valem só nesta visita.
  }
}

/** Maior sequência de acertos já feita em qualquer modo (0 se nunca treinou). */
export function earRecord() {
  const { best } = readEarSettings()
  return Math.max(0, ...EAR_MODES.map((m) => best[m]))
}

/* ---------- Sorteio ---------- */

const randomInt = (n) => Math.floor(Math.random() * n)
const pick = (list) => list[randomInt(list.length)]

/** Sorteia evitando repetir `avoid` (quando há outra opção). */
function pickOther(list, avoid, same = (a, b) => a === b) {
  const options = list.length > 1 && avoid != null ? list.filter((x) => !same(x, avoid)) : list
  return pick(options)
}

/** Tônica (MIDI) no registro médio-grave do violão: Dó3 a Si3. */
const lowRoot = (pc) => 48 + pc

/**
 * Nota: uma altura dentro da extensão (só naturais, se pedido), sem repetir a classe da anterior.
 * Com `reference`, o Lá4 (440 Hz) toca antes.
 * @returns {{ mode: 'note', answer: number, midi: number, notes: Array }}
 */
export function makeNoteRound(settings, previous) {
  const [low, high] = NOTE_RANGES[settings.range]
  const allowed = settings.notes === 'naturals' ? NATURAL_PCS : Array.from({ length: 12 }, (_, i) => i)
  const pc = pickOther(allowed, previous?.answer)
  const candidates = []
  for (let m = low; m <= high; m++) if (m % 12 === pc) candidates.push(m)
  const midi = pick(candidates)
  return { mode: 'note', answer: pc, midi, reference: settings.reference, notes: noteEvents(midi, settings.reference) }
}

function noteEvents(midi, reference) {
  return reference
    ? [
        { midi: 69, at: 0, length: 1.1 },
        { midi, at: 1.4, length: 1.8 },
      ]
    : [{ midi, at: 0, length: 1.8 }]
}

/** Alturas de um acorde em posição fechada a partir da fundamental (MIDI). */
const chordMidis = (rootMidi, typeId) => chordTypeById[typeId].semitones.map((st) => rootMidi + st)

function chordEvents(midis, voicing) {
  if (voicing === 'arpeggio') {
    // Uma nota de cada vez, da grave para a aguda, cada uma soando até o fim.
    const step = 0.42
    return midis.map((midi, i) => ({ midi, at: i * step, length: (midis.length - i) * step + 1.6 }))
  }
  return midis.map((midi, i) => ({ midi, at: i * 0.03, length: 2.4 }))
}

/**
 * Acorde: um tipo entre os marcados e uma fundamental qualquer (Dó3–Si3), sem repetir o mesmo
 * acorde. “Alternar” troca entre notas juntas e arpejado a cada rodada.
 * @param {number} index  número da rodada (0 = primeira), para alternar
 * @returns {{ mode: 'chord', answer: { type: string, root: number }, voicing: string, notes: Array }}
 */
export function makeChordRound(settings, previous, index = 0) {
  const prev = previous?.answer
  let type
  let root
  do {
    type = pick(settings.types)
    root = randomInt(12)
  } while (prev && type === prev.type && root === prev.root)
  const voicing = settings.voicing === 'alternate' ? (index % 2 === 0 ? 'together' : 'arpeggio') : settings.voicing
  return { mode: 'chord', answer: { type, root }, voicing, notes: chordEvents(chordMidis(lowRoot(root), type), voicing) }
}

/**
 * Alturas de uma escala da tônica (MIDI) na direção pedida. Em “sobe e desce”, a menor melódica
 * desce como natural (forma clássica: a subida já a distingue); só descendo, desce pela forma
 * da subida, senão seria igual à menor natural.
 */
function scaleMidis(tonicMidi, typeId, direction) {
  const type = scaleTypeById[typeId]
  const up = [...type.semitones, 12].map((st) => tonicMidi + st)
  if (direction === 'up') return up
  if (direction === 'down') return [...up].reverse()
  const down = type.descending ? [...type.descending, 12].map((st) => tonicMidi + st).reverse() : [...up].reverse()
  return [...up, ...down.slice(1)]
}

const SCALE_STEP = 0.34

function scaleEvents(tonicMidi, typeId, direction, tonic) {
  const midis = scaleMidis(tonicMidi, typeId, direction)
  const offset = tonic ? 1.3 : 0
  const first = direction === 'down' ? tonicMidi + 12 : tonicMidi
  const events = midis.map((midi, i) => ({ midi, at: offset + i * SCALE_STEP, length: i === midis.length - 1 ? 1.6 : SCALE_STEP * 2.5 }))
  return tonic ? [{ midi: first, at: 0, length: 1.1 }, ...events] : events
}

/**
 * Escala: um tipo entre os marcados e uma tônica qualquer (Dó3–Si3), sem repetir o tipo da anterior.
 * Com `tonic`, a tônica (a nota de partida) toca sozinha antes.
 * @returns {{ mode: 'scale', answer: { type: string, root: number }, notes: Array }}
 */
export function makeScaleRound(settings, previous) {
  const type = pickOther(settings.types, previous?.answer?.type)
  const root = randomInt(12)
  return {
    mode: 'scale',
    answer: { type, root },
    direction: settings.direction,
    tonic: settings.tonic,
    notes: scaleEvents(lowRoot(root), type, settings.direction, settings.tonic),
  }
}

export const makeRound = { note: makeNoteRound, chord: makeChordRound, scale: makeScaleRound }

/* ---------- Resposta ---------- */

/**
 * A resposta está certa? Nota: classe de altura. Acorde: o tipo (e a fundamental, se `withRoot`).
 * Escala: o tipo.
 */
export function isCorrect(round, picked, withRoot = false) {
  if (picked == null) return false
  if (round.mode === 'note') return picked === round.answer
  if (round.mode === 'chord') return picked.type === round.answer.type && (!withRoot || picked.root === round.answer.root)
  return picked.type === round.answer.type
}

/**
 * “Ouvir os dois”: a resposta certa e depois a marcada, com uma pausa entre elas.
 * O marcado toca na mesma fundamental (ou no mesmo registro, na nota), para comparar só o que mudou.
 */
export function compareEvents(round, picked) {
  let right
  let wrong
  if (round.mode === 'note') {
    right = [{ midi: round.midi, at: 0, length: 1.6 }]
    const near = round.midi - (round.midi % 12) + picked
    const midi = near - round.midi > 6 ? near - 12 : round.midi - near > 6 ? near + 12 : near
    wrong = [{ midi, at: 0, length: 1.6 }]
  } else if (round.mode === 'chord') {
    right = chordEvents(chordMidis(lowRoot(round.answer.root), round.answer.type), 'together')
    const root = picked.root ?? round.answer.root
    wrong = chordEvents(chordMidis(lowRoot(root), picked.type), 'together')
  } else {
    right = scaleEvents(lowRoot(round.answer.root), round.answer.type, 'up', false)
    wrong = scaleEvents(lowRoot(round.answer.root), picked.type, 'up', false)
  }
  const shift = Math.max(...right.map((n) => n.at)) + 1.8
  return [...right, ...wrong.map((n) => ({ ...n, at: n.at + shift }))]
}
