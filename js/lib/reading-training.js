/**
 * Treino de leitura, sem texto: níveis, ajustes salvos, sorteio das rodadas dos cinco
 * modos (nota, acorde, escala, ritmo, sinais) e correção.
 *
 * Alturas da pauta são ESCRITAS (clave de sol com 8: o violão soa uma oitava abaixo), em objetos
 * { step, octave, alter } que o <Staff> entende; `alter: null` = sem acidente escrito (vale o da
 * armadura ou o natural), 0 = bequadro. Notas soletradas em { letter, alter } (letter 0 = Dó), como
 * em theory.js. Tipos de acorde e de escala usam os ids dos dicionários (chords.js, scales.js).
 */
import { chordNotes, chordTypeById } from '../data/chords.js'
import { scaleNotes, scaleTypeById } from '../data/scales.js'
import { circleKeys, keyData, LETTER_STEPS, letterPitchClass, pitchClass, roots } from '../data/theory.js'
import { EAR_CHORD_GROUPS, EAR_SCALE_GROUPS, ROUND_COUNTS } from './ear-training.js'
import { STRING_MIDIS } from './fretboard-training.js'

export const READING_MODES = ['note', 'chord', 'scale', 'rhythm', 'sign']

/**
 * Tempo para responder (s; null = sem limite). `bpm`: andamento do “Bater o ritmo”, onde o nível
 * muda a velocidade em vez do relógio. `signs`: no modo Nota, os sinais também viram pergunta.
 */
export const READING_LEVELS = {
  beginner: { level: 1, seconds: null, bpm: 60, signs: false },
  intermediate: { level: 2, seconds: 8, bpm: 72, signs: false },
  advanced: { level: 3, seconds: 5, bpm: 84, signs: true },
  master: { level: 4, seconds: 3, bpm: 96, signs: true },
}
export const READING_LEVEL_IDS = Object.keys(READING_LEVELS)

/* ---------- Catálogos (os nomes saem de `tools.reading.*`) ---------- */

/** Extensões do modo Nota, em alturas escritas: dentro da pauta, até 2 linhas suplementares, braço inteiro (Mi2–Mi5 que soam). */
export const NOTE_RANGES = {
  staff: ['E4', 'F5'],
  ledger: ['A3', 'C6'],
  neck: ['E3', 'E6'],
}

/** Sinais que podem aparecer junto com a nota (caixa “Sinais junto com as notas”). */
export const NOTE_SIGN_OPTIONS = ['accidentals', 'keys', 'dynamics', 'articulations', 'ornaments', 'fingering']

/** Sinais desenhados com a nota, por categoria (do Avançado em diante, uma delas vira pergunta). */
export const NOTE_SIGNS = {
  dynamics: ['pp', 'p', 'mp', 'mf', 'f', 'ff'],
  articulations: ['staccato', 'accent', 'tenuto', 'marcato'],
  ornaments: ['trill', 'mordent', 'turn'],
}

export const CHORD_GROUPS = EAR_CHORD_GROUPS
export const SCALE_GROUPS = EAR_SCALE_GROUPS
const ALL_CHORD_TYPES = CHORD_GROUPS.flatMap((g) => g.types)
const ALL_SCALE_TYPES = SCALE_GROUPS.flatMap((g) => g.types)

/** Compassos do modo Ritmo, em semicolcheias: `beat` agrupa as barras; `unit` é o “tempo” contado (semínima; colcheia no 6/8). */
export const METERS = {
  '2/4': { units: 8, beat: 4, unit: 4, count: 2, top: 2, bottom: 4 },
  '3/4': { units: 12, beat: 4, unit: 4, count: 3, top: 3, bottom: 4 },
  '4/4': { units: 16, beat: 4, unit: 4, count: 4, top: 4, bottom: 4 },
  '6/8': { units: 12, beat: 6, unit: 2, count: 6, top: 6, bottom: 8 },
}
export const METER_IDS = Object.keys(METERS)

/** Figuras que se escolhem nos ajustes do Ritmo. */
export const RHYTHM_FIGURE_OPTIONS = ['whole', 'half', 'quarter', 'eighth', 'sixteenth', 'dotted', 'rests', 'triplets']
export const RHYTHM_EXERCISES = ['name', 'count', 'tap']

/** Figuras desenhadas, com a duração em semicolcheias. `base` = figura sem ponto; `rest` = pausa. */
export const FIGURES = {
  whole: { units: 16, base: 'whole' },
  'dotted-half': { units: 12, base: 'half', dotted: true },
  half: { units: 8, base: 'half' },
  'dotted-quarter': { units: 6, base: 'quarter', dotted: true },
  quarter: { units: 4, base: 'quarter' },
  'dotted-eighth': { units: 3, base: 'eighth', dotted: true },
  eighth: { units: 2, base: 'eighth' },
  sixteenth: { units: 1, base: 'sixteenth' },
  'triplet-eighth': { units: 4 / 3, base: 'eighth', triplet: true },
  'rest-whole': { units: 16, base: 'whole', rest: true },
  'rest-half': { units: 8, base: 'half', rest: true },
  'rest-quarter': { units: 4, base: 'quarter', rest: true },
  'rest-eighth': { units: 2, base: 'eighth', rest: true },
  'rest-sixteenth': { units: 1, base: 'sixteenth', rest: true },
}
const FIGURE_ORDER = Object.keys(FIGURES)
const BASE_FIGURES = ['whole', 'half', 'quarter', 'eighth', 'sixteenth']

/** Sinais do modo Sinais, por grupo (ids em `tools.reading.signs.<id>`). */
export const SIGN_GROUPS = {
  dynamics: ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'sfz', 'crescendo', 'diminuendo'],
  articulations: ['staccato', 'accent', 'tenuto', 'marcato', 'slur'],
  ornaments: ['trill', 'mordent', 'turn', 'appoggiatura'],
  tempo: ['fermata', 'ritardando', 'accelerando', 'a-tempo', 'dolce'],
  repeats: ['repeat', 'da-capo', 'dal-segno', 'segno', 'coda', 'fine'],
  technique: ['barre', 'harmonic', 'string-number', 'pluck', 'finger'],
}
export const SIGN_GROUP_IDS = Object.keys(SIGN_GROUPS)
const SIGN_GROUP_OF = Object.fromEntries(SIGN_GROUP_IDS.flatMap((g) => SIGN_GROUPS[g].map((id) => [id, g])))

/* ---------- Ajustes ---------- */

export const DEFAULT_READING_SETTINGS = {
  note: { level: 'beginner', rounds: 10, range: 'ledger', answerWith: 'buttons', signs: ['accidentals', 'keys', 'dynamics', 'articulations'] },
  chord: { level: 'beginner', rounds: 10, types: ['major', 'minor', 'diminished', 'augmented'], position: 'root', answer: 'full' },
  scale: { level: 'beginner', rounds: 10, types: ['major', 'natural-minor', 'harmonic-minor', 'melodic-minor'], direction: 'up', keySignature: false },
  rhythm: { level: 'beginner', rounds: 10, exercise: 'name', meters: ['2/4', '3/4', '4/4'], figures: ['whole', 'half', 'quarter', 'eighth', 'dotted', 'rests'] },
  sign: { level: 'beginner', rounds: 10, groups: ['dynamics', 'articulations', 'ornaments'] },
}

/** Quantos itens precisam ficar marcados em cada lista (os tipos viram respostas: pelo menos dois). */
export const MIN_SELECTED = { types: 2, meters: 1, figures: 1, groups: 1 }

const STORAGE_KEY = 'classicista-tools:reading'

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback)
const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback)
const listOf = (value, allowed, fallback, min = 1) => {
  const list = Array.isArray(value) ? allowed.filter((v) => value.includes(v)) : []
  return list.length >= min ? list : fallback
}

/** Confere um objeto salvo campo a campo (valores desconhecidos voltam ao padrão). */
function sanitize(saved) {
  const d = DEFAULT_READING_SETTINGS
  const s = saved && typeof saved === 'object' ? saved : {}
  const common = (m, base) => ({
    level: oneOf(m.level, READING_LEVEL_IDS, base.level),
    rounds: oneOf(Number(m.rounds), ROUND_COUNTS, base.rounds),
  })
  const n = s.note ?? {}
  const c = s.chord ?? {}
  const sc = s.scale ?? {}
  const r = s.rhythm ?? {}
  const sg = s.sign ?? {}
  const best = s.best ?? {}
  return {
    note: {
      ...common(n, d.note),
      range: oneOf(n.range, Object.keys(NOTE_RANGES), d.note.range),
      answerWith: oneOf(n.answerWith, ['buttons', 'guitar'], d.note.answerWith),
      signs: Array.isArray(n.signs) ? NOTE_SIGN_OPTIONS.filter((v) => n.signs.includes(v)) : d.note.signs,
    },
    chord: {
      ...common(c, d.chord),
      types: listOf(c.types, ALL_CHORD_TYPES, d.chord.types, MIN_SELECTED.types),
      position: oneOf(c.position, ['root', 'inversions'], d.chord.position),
      answer: oneOf(c.answer, ['full', 'type'], d.chord.answer),
    },
    scale: {
      ...common(sc, d.scale),
      types: listOf(sc.types, ALL_SCALE_TYPES, d.scale.types, MIN_SELECTED.types),
      direction: oneOf(sc.direction, ['up', 'down', 'both'], d.scale.direction),
      keySignature: bool(sc.keySignature, d.scale.keySignature),
    },
    rhythm: {
      ...common(r, d.rhythm),
      exercise: oneOf(r.exercise, RHYTHM_EXERCISES, d.rhythm.exercise),
      meters: listOf(r.meters, METER_IDS, d.rhythm.meters),
      figures: listOf(r.figures, RHYTHM_FIGURE_OPTIONS, d.rhythm.figures),
    },
    sign: {
      ...common(sg, d.sign),
      groups: listOf(sg.groups, SIGN_GROUP_IDS, d.sign.groups),
    },
    best: Object.fromEntries(READING_MODES.map((m) => [m, Math.max(0, Math.floor(Number(best[m]) || 0))])),
  }
}

/** Ajustes e recordes salvos no aparelho (localStorage `classicista-tools:reading`); sem nada salvo, os padrões. */
export function readReadingSettings() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY)))
  } catch {
    return sanitize(null)
  }
}

export function writeReadingSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage indisponível: os ajustes valem só nesta visita.
  }
}

/** Maior sequência de acertos já feita em qualquer modo (0 se nunca treinou). */
export function readingRecord() {
  const { best } = readReadingSettings()
  return Math.max(0, ...READING_MODES.map((m) => best[m]))
}

/* ---------- Utilidades ---------- */

const randomInt = (n) => Math.floor(Math.random() * n)
const pick = (list) => list[randomInt(list.length)]
const shuffle = (list) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
function pickOther(list, avoid, same = (a, b) => a === b) {
  const options = list.length > 1 && avoid != null ? list.filter((x) => !same(x, avoid)) : list
  return pick(options)
}

/** Índice diatônico de uma altura escrita (C0 = 0). */
const diatonic = (letter, octave) => octave * 7 + letter
const STEP_INDEX = Object.fromEntries(LETTER_STEPS.map((s, i) => [s, i]))
const parseRange = (text) => diatonic(STEP_INDEX[text[0]], Number(text.slice(1)))

/** MIDI de uma altura escrita (letra, oitava, alteração real). */
const writtenMidi = (letter, octave, alter) => (octave + 1) * 12 + letterPitchClass(letter) + alter

/** Armaduras: posição na clave de sol das alterações, na ordem dos sustenidos e dos bemóis. */
const SHARP_LETTERS = [3, 0, 4, 1, 5, 2, 6]
const FLAT_LETTERS = [6, 2, 5, 1, 4, 0, 3]
const SHARP_POS = ['F#5', 'C#5', 'G#5', 'D#5', 'A#4', 'E#5', 'B#4']
const FLAT_POS = ['Bb4', 'Eb5', 'Ab4', 'Db5', 'Gb4', 'Cb5', 'Fb4']

/** Armadura a partir de notas soletradas (os acidentes de uma escala); null se não formar uma armadura. */
function signatureOf(notes) {
  const altered = notes.filter((n) => n.alter !== 0)
  if (!altered.length) return { alters: {}, pitches: [] }
  const sharps = altered.every((n) => n.alter === 1)
  const flats = altered.every((n) => n.alter === -1)
  if (!sharps && !flats) return null
  const order = sharps ? SHARP_LETTERS : FLAT_LETTERS
  const letters = new Set(altered.map((n) => n.letter))
  if (!order.slice(0, letters.size).every((l) => letters.has(l))) return null
  return {
    alters: Object.fromEntries([...letters].map((l) => [l, sharps ? 1 : -1])),
    pitches: (sharps ? SHARP_POS : FLAT_POS).slice(0, letters.size),
  }
}

/**
 * Escreve uma sequência de notas num compasso: acidente só quando muda o que vale para aquela
 * linha/espaço (armadura ou acidente anterior no mesmo compasso), bequadro quando volta ao natural.
 */
function writeMeasure(notes, keyAlters = {}) {
  const current = {}
  return notes.map(({ letter, octave, alter }) => {
    const slot = `${letter}:${octave}`
    const valid = slot in current ? current[slot] : (keyAlters[letter] ?? 0)
    current[slot] = alter
    return { step: LETTER_STEPS[letter], octave, alter: alter === valid ? null : alter }
  })
}

/** As 12 notas de `roots` cuja soletração (acorde ou escala) não tem dobrado sustenido/bemol. */
function plainRoots(spell) {
  const list = roots.filter((r) => spell(r).every((n) => Math.abs(n.alter) <= 1))
  return list.length ? list : roots
}
const sameRoot = (a, b) => pitchClass(a) === pitchClass(b)

/* ---------- Nota ---------- */

/** Posição no violão (afinação padrão, até a casa 12) e dedo da mão esquerda para uma altura que soa. */
function fingeringFor(midi) {
  const options = []
  STRING_MIDIS.forEach((open, i) => {
    const fret = midi - open
    if (fret >= 0 && fret <= 12) options.push({ string: i + 1, fret })
  })
  if (!options.length) return null
  const { string, fret } = pick(options)
  return { string, fret, finger: fret === 0 ? 0 : 1 + ((fret - 1) % 4) }
}

/** Opções de resposta de um sinal: o certo e mais três da mesma lista, na ordem da lista. */
function signOptions(list, answer) {
  const others = shuffle(list.filter((x) => x !== answer)).slice(0, 3)
  return list.filter((x) => x === answer || others.includes(x))
}

/**
 * Nota: uma altura dentro da extensão, sem repetir a anterior. Com “Armaduras de clave”, uma
 * armadura sorteada (a nota segue a armadura); com “Acidentes”, às vezes um acidente na nota.
 * Dinâmica, articulação, ornamento e dedilhado aparecem (às vezes) quando marcados; do Avançado
 * em diante, uma dessas categorias vira a 2ª parte da pergunta.
 *
 * @returns {{ mode: 'note', letter, octave, alter, midi, pitch, keySignature: string[], keyAlters,
 *            dynamic, articulation, ornament, fingering, ask: null|{ kind, answer, options } }}
 *          `midi` é a altura que SOA (para responder tocando no violão)
 */
export function makeNoteRound(settings, previous) {
  const on = (id) => settings.signs.includes(id)
  const [low, high] = NOTE_RANGES[settings.range].map(parseRange)

  let key = { alters: {}, pitches: [] }
  if (on('keys')) {
    const k = keyData(randomInt(circleKeys.length), 'major')
    key = { alters: Object.fromEntries(k.accidentals.map((a) => [a.letter, a.alter])), pitches: (k.sign === '♯' ? SHARP_POS : FLAT_POS).slice(0, k.accidentals.length) }
  }

  let note
  for (let tries = 0; tries < 50; tries++) {
    const index = low + randomInt(high - low + 1)
    const letter = index % 7
    const octave = Math.floor(index / 7)
    const base = key.alters[letter] ?? 0
    let alter = base
    if (on('accidentals') && Math.random() < 0.45) {
      const choices = [-1, 0, 1].filter((a) => a !== base && !(a === 1 && (letter === 2 || letter === 6)) && !(a === -1 && (letter === 3 || letter === 0)))
      if (choices.length) alter = pick(choices)
    }
    const midi = writtenMidi(letter, octave, alter) - 12
    if (midi < 40 || midi > 76) continue
    if (previous && previous.letter === letter && previous.octave === octave && previous.alter === alter) continue
    note = { letter, octave, alter, midi, shown: alter === base ? null : alter }
    break
  }
  note ??= { letter: 0, octave: 5, alter: 0, midi: 60, shown: null }

  const asks = READING_LEVELS[settings.level].signs
  const sign = (category, chance) => (on(category) && Math.random() < chance ? pick(NOTE_SIGNS[category]) : null)
  const drawn = { dynamics: sign('dynamics', 0.7), articulations: sign('articulations', 0.6), ornaments: sign('ornaments', 0.45) }
  let ask = null
  if (asks) {
    let kinds = Object.keys(drawn).filter((k) => drawn[k])
    const enabled = Object.keys(NOTE_SIGNS).filter(on)
    if (!kinds.length && enabled.length) {
      const kind = pick(enabled)
      drawn[kind] = pick(NOTE_SIGNS[kind])
      kinds = [kind]
    }
    if (kinds.length) {
      const kind = pick(kinds)
      ask = { kind, answer: drawn[kind], options: signOptions(NOTE_SIGNS[kind], drawn[kind]) }
    }
  }

  return {
    mode: 'note',
    letter: note.letter,
    octave: note.octave,
    alter: note.alter,
    midi: note.midi,
    pitch: { step: LETTER_STEPS[note.letter], octave: note.octave, alter: note.shown },
    fromKey: note.shown == null && note.alter !== 0,
    keySignature: key.pitches,
    keyAlters: key.alters,
    dynamic: drawn.dynamics,
    articulation: drawn.articulations,
    ornament: drawn.ornaments,
    fingering: on('fingering') ? fingeringFor(note.midi) : null,
    ask,
  }
}

/* ---------- Acorde ---------- */

/** Empilha notas a partir da 4ª oitava escrita, cada uma acima da anterior. */
function stack(notes, startOctave = 4) {
  let last = -Infinity
  return notes.map((n) => {
    let index = diatonic(n.letter, startOctave)
    while (index <= last) index += 7
    last = index
    return { letter: n.letter, octave: Math.floor(index / 7), alter: n.alter }
  })
}

/**
 * Acorde: um tipo entre os marcados e uma fundamental (sem dobrados), sem repetir o anterior.
 * “Com inversões” sorteia a nota do baixo. Respostas por nome completo: o certo e mais três
 * (de preferência com a mesma fundamental ou com notas em comum).
 *
 * @returns {{ mode: 'chord', root, type, inversion, notes, pitches, midis, options: Array<{ root, type }> }}
 */
export function makeChordRound(settings, previous) {
  let type
  let root
  for (let tries = 0; tries < 20; tries++) {
    type = pick(settings.types)
    root = pick(plainRoots((r) => chordNotes(r, type)))
    if (!previous || previous.type !== type || !sameRoot(previous.root, root)) break
  }
  const notes = chordNotes(root, type)
  const inversion = settings.position === 'inversions' ? randomInt(notes.length) : 0
  const voiced = stack([...notes.slice(inversion), ...notes.slice(0, inversion)])
  const pitches = writeMeasure(voiced)

  const key = (c) => `${pitchClass(c.root)}:${c.type}`
  const taken = new Set([key({ root, type })])
  const add = (list, c) => {
    if (!c || taken.has(key(c))) return
    taken.add(key(c))
    list.push(c)
  }
  const sameRootPool = []
  shuffle(settings.types).forEach((t) => add(sameRootPool, { root, type: t }))
  const sharedPool = []
  notes.slice(1).forEach((n) => {
    const r = roots.find((x) => pitchClass(x) === pitchClass(n))
    shuffle(settings.types).forEach((t) => add(sharedPool, { root: r, type: t }))
  })
  const options = [...sameRootPool.slice(0, 2), ...shuffle(sharedPool)]
  const rest = shuffle(roots).flatMap((r) => settings.types.map((t) => ({ root: r, type: t })))
  rest.forEach((c) => add(options, c))

  return {
    mode: 'chord',
    root,
    type,
    inversion,
    notes,
    pitches,
    midis: voiced.map((n) => writtenMidi(n.letter, n.octave, n.alter) - 12),
    options: shuffle([{ root, type }, ...options.slice(0, 3)]),
  }
}

/* ---------- Escala ---------- */

/** Escala de onde sai a armadura: menores harmônica e melódica usam a da menor natural; pentatônicas, a da maior ou menor. */
const KEY_SOURCE = { 'harmonic-minor': 'natural-minor', 'melodic-minor': 'natural-minor', 'major-pentatonic': 'major', 'minor-pentatonic': 'natural-minor' }

/** Escalas com as mesmas notas: relativa maior/menor e a maior de onde sai cada modo. */
function relativeScales(root, type) {
  const at = (semitones) => roots.find((r) => pitchClass(r) === (pitchClass(root) + semitones) % 12)
  const parent = scaleTypeById[type].parent
  if (type === 'major') return [{ root: at(9), type: 'natural-minor' }]
  if (type === 'natural-minor') return [{ root: at(3), type: 'major' }]
  if (type === 'major-pentatonic') return [{ root: at(9), type: 'minor-pentatonic' }]
  if (type === 'minor-pentatonic') return [{ root: at(3), type: 'major-pentatonic' }]
  if (parent != null) return [{ root: at(12 - parent), type: 'major' }]
  return []
}

/**
 * Escala: um tipo entre os marcados (sem repetir o anterior) e uma tônica sem dobrados, escrita
 * subindo, descendo ou subindo e descendo (a menor melódica desce como natural), com ou sem
 * armadura. Respostas: o certo e mais três (mesma tônica, relativas, outras).
 *
 * @returns {{ mode: 'scale', root, type, direction, pitches, keySignature: string[], midis, options }}
 */
export function makeScaleRound(settings, previous) {
  const type = pickOther(settings.types, previous?.type)
  const root = pick(plainRoots((r) => scaleNotes(r, type)))
  const up = stack([...scaleNotes(root, type), root])
  let sequence
  if (settings.direction === 'up') sequence = up
  else if (settings.direction === 'down') sequence = [...up].reverse()
  else {
    const descending = scaleTypeById[type].descending ? stack([...scaleNotes(root, 'natural-minor'), root]) : up
    sequence = [...up, ...[...descending].reverse().slice(1)]
  }
  const signature = settings.keySignature ? signatureOf(scaleNotes(root, KEY_SOURCE[type] ?? type)) : null
  const pitches = writeMeasure(sequence, signature?.alters)

  const key = (c) => `${pitchClass(c.root)}:${c.type}`
  const taken = new Set([key({ root, type })])
  const options = []
  const add = (c) => {
    if (!c?.root || !settings.types.includes(c.type) || taken.has(key(c))) return
    taken.add(key(c))
    options.push(c)
  }
  shuffle(settings.types)
    .slice(0, 2)
    .forEach((t) => add({ root, type: t }))
  relativeScales(root, type).forEach(add)
  shuffle(settings.types).forEach((t) => add({ root, type: t }))
  shuffle(roots).forEach((r) => settings.types.forEach((t) => add({ root: r, type: t })))

  return {
    mode: 'scale',
    root,
    type,
    direction: settings.direction,
    pitches,
    keySignature: signature?.pitches ?? [],
    midis: sequence.map((n) => writtenMidi(n.letter, n.octave, n.alter) - 12),
    options: shuffle([{ root, type }, ...options.slice(0, 3)]),
  }
}

/* ---------- Ritmo ---------- */

/** Figuras que podem sair com os ajustes marcados. */
export function allowedFigures(choices) {
  const bases = BASE_FIGURES.filter((b) => choices.includes(b))
  const out = [...bases]
  if (choices.includes('dotted')) ['half', 'quarter', 'eighth'].filter((b) => bases.includes(b)).forEach((b) => out.push(`dotted-${b}`))
  if (choices.includes('rests')) bases.forEach((b) => out.push(`rest-${b}`))
  if (choices.includes('triplets')) out.push('triplet-eighth')
  return out
}

/** A figura cabe na posição `at` (em semicolcheias) sem atravessar o tempo ou o meio do 4/4? */
function fits(meter, id, at) {
  const m = METERS[meter]
  if (id === 'triplet-eighth') return m.beat === 4 && at % 4 === 0 && at + 4 <= m.units
  const { units } = FIGURES[id]
  if (at + units > m.units) return false
  if (units > m.beat && units % m.beat !== 0) {
    // Só a semínima pontuada no x/4: começa no tempo e não passa do meio do 4/4.
    if (m.beat !== 4 || units !== 6 || at % 4 !== 0) return false
    return meter !== '4/4' || Math.floor(at / 8) === Math.floor((at + units - 0.001) / 8)
  }
  if (units >= m.beat) {
    if (at % m.beat !== 0) return false
    if (meter === '4/4' && units === 8) return at % 8 === 0
    if (units > m.beat * 2 || (units === 12 && meter !== '6/8')) return at === 0
    return true
  }
  return Math.floor(at / m.beat) === Math.floor((at + units - 0.001) / m.beat)
}

/** Figuras longas saem mais (senão o compasso vira uma chuva de semicolcheias); pausas, menos. */
function weightedPick(ids) {
  const weights = ids.map((id) => {
    const f = FIGURES[id]
    return (f.triplet ? 3 : Math.sqrt(f.units)) * (f.rest ? 0.35 : 1)
  })
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < ids.length; i++) {
    r -= weights[i]
    if (r <= 0) return ids[i]
  }
  return ids.at(-1)
}

/** A figura cabe em algum lugar do compasso? */
const fitsMeter = (meter, id) => {
  for (let at = 0; at < METERS[meter].units; at++) if (fits(meter, id, at)) return true
  return false
}

/** Um compasso preenchido com as figuras permitidas (completa com semínima, colcheia ou semicolcheia se faltar). */
function fillMeasure(meter, allowed) {
  const m = METERS[meter]
  const events = []
  let at = 0
  let group = 0
  while (at < m.units) {
    const afterRest = events.length > 0 && FIGURES[events.at(-1).id].rest
    let candidates = allowed.filter((id) => fits(meter, id, at) && !(afterRest && FIGURES[id].rest))
    let filler = false
    if (!candidates.length) {
      candidates = [['quarter', 'eighth', 'sixteenth'].find((id) => fits(meter, id, at))]
      filler = true
    }
    const id = weightedPick(candidates)
    if (id === 'triplet-eighth') {
      group += 1
      for (let i = 0; i < 3; i++) events.push({ id, at: at + (i * 4) / 3, units: 4 / 3, tuplet: group, filler })
      at += 4
    } else {
      events.push({ id, at, units: FIGURES[id].units, filler })
      at += FIGURES[id].units
    }
  }
  return events
}

/** Duração em tempos (semínima = 1; no 6/8, colcheia = 1). */
export const figureBeats = (meter, id) => FIGURES[id].units / METERS[meter].unit

/**
 * Ritmo: um compasso sorteado entre os marcados, com as figuras permitidas, e uma figura destacada
 * (nomear ou contar). Em “Bater o ritmo”, nada é destacado: `onsets` são os ataques (em tempos).
 *
 * @returns {{ mode: 'rhythm', exercise, meter, events, highlight: number|null, answer: string, beats: number,
 *            options: string[], beatOptions: number[], onsets: number[] }}
 */
export function makeRhythmRound(settings, previous) {
  const allowed = allowedFigures(settings.figures)
  const meter = pick(settings.meters)
  let events = []
  for (let tries = 0; tries < 25; tries++) {
    events = fillMeasure(meter, allowed)
    const rests = events.filter((e) => FIGURES[e.id].rest).length
    const good = events.length >= 2 && events.some((e) => !e.filler) && rests <= events.length / 2
    if (good && (settings.exercise === 'tap' ? events.some((e) => !FIGURES[e.id].rest) : true)) break
  }

  const choosable = events.map((e, i) => ({ e, i })).filter(({ e }) => !e.filler)
  const pool = choosable.length ? choosable : events.map((e, i) => ({ e, i }))
  const others = pool.filter(({ e }) => e.id !== previous?.answer)
  const highlight = settings.exercise === 'tap' ? null : pick(others.length ? others : pool).i
  const answer = highlight == null ? null : events[highlight].id

  const options = []
  if (answer) {
    const near = shuffle(allowed.filter((id) => id !== answer && fitsMeter(meter, id)))
    const far = shuffle(FIGURE_ORDER.filter((id) => id !== answer && !near.includes(id) && fitsMeter(meter, id)))
    options.push(answer, ...[...near, ...far].slice(0, 3))
    options.sort((a, b) => FIGURE_ORDER.indexOf(a) - FIGURE_ORDER.indexOf(b))
  }

  const beats = answer ? figureBeats(meter, answer) : 0
  const beatOptions = []
  if (answer) {
    const values = new Set([beats])
    const candidates = shuffle([...allowed, ...FIGURE_ORDER].filter((id) => fitsMeter(meter, id)).map((id) => figureBeats(meter, id)))
    for (const b of candidates) {
      if (values.size >= 4) break
      values.add(b)
    }
    beatOptions.push(...[...values].sort((a, b) => a - b))
  }

  return {
    mode: 'rhythm',
    exercise: settings.exercise,
    meter,
    events,
    highlight,
    answer,
    beats,
    options,
    beatOptions,
    onsets: events.filter((e) => !FIGURES[e.id].rest).map((e) => e.at / METERS[meter].unit),
  }
}

/**
 * Confere as batidas (em tempos desde o começo do compasso) contra os ataques: cada ataque casa
 * com uma batida dentro da margem (até 0,2 tempo, ou metade da menor distância entre ataques).
 * @returns {{ hits: number, total: number, extra: number, correct: boolean }}
 */
export function gradeTaps(round, taps) {
  const { onsets } = round
  const gaps = onsets.slice(1).map((o, i) => o - onsets[i])
  const tolerance = Math.min(0.2, ...gaps.map((g) => g / 2))
  const used = new Set()
  let hits = 0
  for (const onset of onsets) {
    let best = -1
    taps.forEach((tap, i) => {
      if (used.has(i) || Math.abs(tap - onset) > tolerance) return
      if (best < 0 || Math.abs(tap - onset) < Math.abs(taps[best] - onset)) best = i
    })
    if (best >= 0) {
      used.add(best)
      hits += 1
    }
  }
  const extra = taps.length - hits
  return { hits, total: onsets.length, extra, correct: hits === onsets.length && extra === 0 }
}

/* ---------- Sinais ---------- */

const SIGN_PITCHES = ['G4', 'A4', 'B4', 'C5', 'D5']

/**
 * Sinal: um entre os grupos marcados, sem repetir o anterior, numa nota da pauta. Respostas: o
 * certo e mais três, de preferência do mesmo grupo.
 * @returns {{ mode: 'sign', sign: string, group: string, pitch: string, detail: object, options: string[] }}
 */
export function makeSignRound(settings, previous) {
  const all = settings.groups.flatMap((g) => SIGN_GROUPS[g])
  const sign = pickOther(all, previous?.sign)
  const group = SIGN_GROUP_OF[sign]
  const same = shuffle(SIGN_GROUPS[group].filter((s) => s !== sign))
  const others = shuffle(all.filter((s) => SIGN_GROUP_OF[s] !== group))
  const rest = shuffle(SIGN_GROUP_IDS.flatMap((g) => SIGN_GROUPS[g]).filter((s) => s !== sign && !same.includes(s) && !others.includes(s)))
  const options = shuffle([sign, ...[...same, ...others, ...rest].slice(0, 3)])
  return {
    mode: 'sign',
    sign,
    group,
    pitch: pick(SIGN_PITCHES),
    detail: { string: 1 + randomInt(6), finger: 1 + randomInt(4), pluck: pick(['p', 'i', 'm', 'a']), fret: 2 + randomInt(8) },
    options,
  }
}

export const makeReadingRound = { note: makeNoteRound, chord: makeChordRound, scale: makeScaleRound, rhythm: makeRhythmRound, sign: makeSignRound }

/* ---------- Resposta ---------- */

/**
 * A resposta está certa?
 * - nota: `{ letter, alter }` (botões) ou `{ midi }` (tocada no violão: a mesma altura que soa), mais `sign` se houver 2ª parte;
 * - acorde: `{ type, root? }` (a fundamental conta no “Nome completo”);
 * - escala: `{ type, root }`; ritmo: `{ id }` (nomear), `{ beats }` (contar) ou `{ taps }` (bater); sinal: `{ sign }`.
 */
export function isReadingCorrect(round, picked, { withRoot = true } = {}) {
  if (picked == null) return false
  switch (round.mode) {
    case 'note': {
      const note = picked.midi != null ? picked.midi === round.midi : picked.letter === round.letter && picked.alter === round.alter
      return note && (!round.ask || picked.sign === round.ask.answer)
    }
    case 'chord':
      return picked.type === round.type && (!withRoot || sameRoot(picked.root, round.root))
    case 'scale':
      return picked.type === round.type && sameRoot(picked.root, round.root)
    case 'rhythm':
      if (round.exercise === 'tap') return gradeTaps(round, picked.taps).correct
      if (round.exercise === 'count') return picked.beats === round.beats
      return picked.id === round.answer
    case 'sign':
      return picked.sign === round.sign
    default:
      return false
  }
}

/** Notas para ouvir a resposta (acorde junto, escala nota a nota), para playNotes de synth.js. */
export function roundSound(round) {
  if (round.mode === 'chord') return round.midis.map((midi, i) => ({ midi, at: i * 0.03, length: 2.2 }))
  if (round.mode === 'scale') return round.midis.map((midi, i) => ({ midi, at: i * 0.32, length: i === round.midis.length - 1 ? 1.4 : 0.8 }))
  if (round.mode === 'note') return [{ midi: round.midi, at: 0, length: 1.6 }]
  return []
}

export { chordTypeById, scaleTypeById }
