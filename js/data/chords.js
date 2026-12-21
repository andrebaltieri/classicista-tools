/**
 * Dicionário de acordes, sem texto: tipos, digitações no braço, pauta e acordes relacionados.
 * Os nomes (notas, tipos, títulos das digitações) saem das mensagens no idioma da tela.
 *
 * As digitações são geradas a partir de formas: as móveis (estilo CAGED) com a fundamental na
 * 6ª corda (forma de Mi), na 5ª (forma de Lá) ou na 4ª (forma de Ré), transpostas para cada nota;
 * na casa 0 elas viram o acorde em posição aberta. Mais alguns acordes abertos que não saem de
 * forma móvel (Dó, Sol, Dó7, Si7…). Arrays de cordas vão da 6ª (grave, índice 0) à 1ª (aguda).
 */
import { circleIndexOfPitch, circleKeys, letterPitchClass, LETTER_STEPS, pitchClass, roots, spellDegrees } from './theory.js'

/**
 * Tipos de acorde. `id` vai na URL (?type=minor-7); `suffix` é a cifra (internacional, igual em
 * todos os idiomas); `formula` e `intervals` acompanham `semitones` nota a nota; `lower` marca os
 * tipos menores (o alemão escreve a nota em minúscula: a-Moll).
 */
export const chordTypes = [
  { id: 'major', suffix: '', semitones: [0, 4, 7], steps: [0, 2, 4], formula: ['1', '3', '5'], intervals: ['root', 'majorThird', 'fifth'] },
  { id: 'minor', suffix: 'm', semitones: [0, 3, 7], steps: [0, 2, 4], formula: ['1', '♭3', '5'], intervals: ['root', 'minorThird', 'fifth'], lower: true },
  { id: 'dominant-7', suffix: '7', semitones: [0, 4, 7, 10], steps: [0, 2, 4, 6], formula: ['1', '3', '5', '♭7'], intervals: ['root', 'majorThird', 'fifth', 'minorSeventh'] },
  { id: 'major-7', suffix: 'maj7', semitones: [0, 4, 7, 11], steps: [0, 2, 4, 6], formula: ['1', '3', '5', '7'], intervals: ['root', 'majorThird', 'fifth', 'majorSeventh'] },
  { id: 'minor-7', suffix: 'm7', semitones: [0, 3, 7, 10], steps: [0, 2, 4, 6], formula: ['1', '♭3', '5', '♭7'], intervals: ['root', 'minorThird', 'fifth', 'minorSeventh'], lower: true },
  { id: 'diminished', suffix: 'dim', semitones: [0, 3, 6], steps: [0, 2, 4], formula: ['1', '♭3', '♭5'], intervals: ['root', 'minorThird', 'dimFifth'], lower: true },
  { id: 'augmented', suffix: 'aug', semitones: [0, 4, 8], steps: [0, 2, 4], formula: ['1', '3', '♯5'], intervals: ['root', 'majorThird', 'augFifth'] },
  { id: 'sus2', suffix: 'sus2', semitones: [0, 2, 7], steps: [0, 1, 4], formula: ['1', '2', '5'], intervals: ['root', 'second', 'fifth'] },
  { id: 'sus4', suffix: 'sus4', semitones: [0, 5, 7], steps: [0, 3, 4], formula: ['1', '4', '5'], intervals: ['root', 'fourth', 'fifth'] },
  { id: 'half-diminished', suffix: 'm7♭5', semitones: [0, 3, 6, 10], steps: [0, 2, 4, 6], formula: ['1', '♭3', '♭5', '♭7'], intervals: ['root', 'minorThird', 'dimFifth', 'minorSeventh'], lower: true },
]

export const chordTypeById = Object.fromEntries(chordTypes.map((t) => [t.id, t]))

/** Cordas soltas em MIDI (Mi2 Lá2 Ré3 Sol3 Si3 Mi4), da 6ª à 1ª. */
const OPEN_MIDI = [40, 45, 50, 55, 59, 64]
/** Corda da fundamental em cada forma móvel (índice 0 = 6ª corda). */
const ROOT_STRING = { E: 0, A: 1, D: 2 }
const X = null

/**
 * Formas móveis por tipo. `frets` em casas relativas à fundamental (X = não tocar); `fingers` e
 * `barre` valem para a forma transposta (pestana com o dedo 1 na casa da fundamental, salvo
 * `barre.offset`). `open` descreve a mesma forma na casa 0 (acorde aberto): dedos próprios e,
 * se precisar, outras casas; `open: false` pula a versão aberta. `level`: 1 fácil, 2 médio, 3 difícil.
 */
const SHAPES = {
  major: [
    { shape: 'E', frets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1], barre: { from: 0, to: 5 }, level: 2, open: { fingers: [X, 2, 3, 1, X, X] } },
    { shape: 'A', frets: [X, 0, 2, 2, 2, 0], fingers: [X, 1, 2, 3, 4, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 1, 2, 3, X] } },
    { shape: 'D', frets: [X, X, 0, 2, 3, 2], fingers: [X, X, 1, 2, 4, 3], level: 2, open: { fingers: [X, X, X, 1, 3, 2] } },
  ],
  minor: [
    { shape: 'E', frets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1], barre: { from: 0, to: 5 }, level: 2, open: { fingers: [X, 2, 3, X, X, X] } },
    { shape: 'A', frets: [X, 0, 2, 2, 1, 0], fingers: [X, 1, 3, 4, 2, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 2, 3, 1, X] } },
    { shape: 'D', frets: [X, X, 0, 2, 3, 1], fingers: [X, X, 1, 3, 4, 2], level: 2, open: { fingers: [X, X, X, 2, 3, 1] } },
  ],
  'dominant-7': [
    { shape: 'E', frets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1], barre: { from: 0, to: 5 }, level: 2, open: { fingers: [X, 2, X, 1, X, X] } },
    { shape: 'A', frets: [X, 0, 2, 0, 2, 0], fingers: [X, 1, 3, 1, 4, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 2, X, 3, X] } },
    { shape: 'D', frets: [X, X, 0, 2, 1, 2], fingers: [X, X, 1, 3, 2, 4], level: 2, open: { fingers: [X, X, X, 2, 1, 3] } },
  ],
  'major-7': [
    {
      shape: 'E',
      frets: [0, X, 1, 1, 0, X],
      fingers: [1, X, 2, 3, 1, X],
      barre: { from: 0, to: 4 },
      level: 2,
      open: { frets: [0, 2, 1, 1, 0, 0], fingers: [X, 3, 1, 2, X, X] },
    },
    { shape: 'A', frets: [X, 0, 2, 1, 2, 0], fingers: [X, 1, 3, 2, 4, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 2, 1, 3, X] } },
    {
      shape: 'D',
      frets: [X, X, 0, 2, 2, 2],
      fingers: [X, X, 1, 3, 3, 3],
      barre: { offset: 2, from: 3, to: 5, finger: 3 },
      level: 2,
      open: { fingers: [X, X, X, 1, 1, 1], barre: { offset: 2, from: 3, to: 5, finger: 1 } },
    },
  ],
  'minor-7': [
    { shape: 'E', frets: [0, 2, 0, 0, 0, 0], fingers: [1, 3, 1, 1, 1, 1], barre: { from: 0, to: 5 }, level: 2, open: { fingers: [X, 2, X, X, X, X] } },
    { shape: 'A', frets: [X, 0, 2, 0, 1, 0], fingers: [X, 1, 3, 1, 2, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 2, X, 1, X] } },
    {
      shape: 'D',
      frets: [X, X, 0, 2, 1, 1],
      fingers: [X, X, 1, 3, 2, 2],
      barre: { offset: 1, from: 4, to: 5, finger: 2 },
      level: 2,
      open: { fingers: [X, X, X, 2, 1, 1], barre: { offset: 1, from: 4, to: 5, finger: 1 } },
    },
  ],
  diminished: [
    { shape: 'E', frets: [0, 1, 2, 0, X, X], fingers: [1, 2, 3, 1, X, X], barre: { from: 0, to: 3 }, level: 3, open: { fingers: [X, 1, 2, X, X, X], level: 2 } },
    { shape: 'A', frets: [X, 0, 1, 2, 1, X], fingers: [X, 1, 2, 4, 3, X], level: 2, open: { fingers: [X, X, 1, 3, 2, X] } },
    { shape: 'D', frets: [X, X, 0, 1, 3, 1], fingers: [X, X, 1, 2, 4, 3], level: 2, open: { fingers: [X, X, X, 1, 3, 2] } },
  ],
  augmented: [
    { shape: 'E', frets: [0, 3, 2, 1, X, X], fingers: [1, 4, 3, 2, X, X], level: 2, open: { fingers: [X, 3, 2, 1, X, X] } },
    { shape: 'A', frets: [X, 0, 3, 2, 2, X], fingers: [X, 1, 4, 2, 3, X], level: 2, open: { frets: [X, 0, 3, 2, 2, 1], fingers: [X, X, 4, 2, 3, 1] } },
    { shape: 'D', frets: [X, X, 0, 3, 3, 2], fingers: [X, X, 1, 3, 4, 2], level: 2, open: { fingers: [X, X, X, 2, 3, 1] } },
  ],
  sus2: [
    { shape: 'A', frets: [X, 0, 2, 2, 0, 0], fingers: [X, 1, 3, 4, 1, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 1, 2, X, X] } },
    { shape: 'D', frets: [X, X, 0, 2, 3, 0], fingers: [X, X, 1, 3, 4, 1], barre: { from: 2, to: 5 }, level: 2, open: { fingers: [X, X, X, 1, 3, X] } },
  ],
  sus4: [
    { shape: 'E', frets: [0, 2, 2, 2, 0, 0], fingers: [1, 2, 3, 4, 1, 1], barre: { from: 0, to: 5 }, level: 2, open: { fingers: [X, 2, 3, 4, X, X] } },
    { shape: 'A', frets: [X, 0, 2, 2, 3, 0], fingers: [X, 1, 2, 3, 4, 1], barre: { from: 1, to: 5 }, level: 2, open: { fingers: [X, X, 1, 2, 3, X] } },
    { shape: 'D', frets: [X, X, 0, 2, 3, 3], fingers: [X, X, 1, 2, 3, 4], level: 2, open: { fingers: [X, X, X, 1, 2, 3] } },
  ],
  'half-diminished': [
    { shape: 'E', frets: [0, X, 0, 0, -1, X], fingers: [2, X, 3, 4, 1, X], level: 2, open: false },
    { shape: 'A', frets: [X, 0, 1, 0, 1, X], fingers: [X, 1, 3, 2, 4, X], level: 2, open: { fingers: [X, X, 1, X, 2, X] } },
    {
      shape: 'D',
      frets: [X, X, 0, 1, 1, 1],
      fingers: [X, X, 1, 2, 2, 2],
      barre: { offset: 1, from: 3, to: 5, finger: 2 },
      level: 2,
      open: { fingers: [X, X, X, 1, 1, 1], barre: { offset: 1, from: 3, to: 5, finger: 1 } },
    },
  ],
}

/** Acordes abertos que não saem das formas móveis: fundamental (classe de altura) e casas absolutas. */
const OPEN_CHORDS = {
  major: [
    { root: 0, frets: [X, 3, 2, 0, 1, 0], fingers: [X, 3, 2, X, 1, X], level: 1 }, // Dó
    { root: 7, frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, X, X, X, 3], level: 1 }, // Sol
  ],
  'dominant-7': [
    { root: 0, frets: [X, 3, 2, 3, 1, 0], fingers: [X, 3, 2, 4, 1, X], level: 1 }, // Dó7
    { root: 7, frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, X, X, X, 1], level: 1 }, // Sol7
    { root: 11, frets: [X, 2, 1, 2, 0, 2], fingers: [X, 2, 1, 3, X, 4], level: 2 }, // Si7
  ],
  'major-7': [
    { root: 0, frets: [X, 3, 2, 0, 0, 0], fingers: [X, 3, 2, X, X, X], level: 1 }, // Dómaj7
    { root: 5, frets: [X, X, 3, 2, 1, 0], fingers: [X, X, 3, 2, 1, X], level: 1 }, // Fámaj7
    { root: 7, frets: [3, 2, 0, 0, 0, 2], fingers: [2, 1, X, X, X, 3], level: 1 }, // Solmaj7
  ],
  augmented: [
    { root: 0, frets: [X, 3, 2, 1, 1, 0], fingers: [X, 4, 3, 1, 2, X], level: 2 }, // Dóaug
  ],
}

const FRETS_SHOWN = 5 // o diagrama desenha 5 casas
const MAX_FRET = 15

/** Classe de altura (0–11) de uma nota { letter, alter }. */
const pcOf = (n) => pitchClass(n)

/** Monta uma digitação com casas absolutas; calcula tipo, posição e o que soa em cada corda. */
function voicing({ frets, fingers, barre, level }, root, type) {
  const fretted = frets.filter((f) => f != null && f > 0)
  const min = fretted.length ? Math.min(...fretted) : 0
  const max = fretted.length ? Math.max(...fretted) : 0
  const hasOpen = frets.some((f) => f === 0)
  const rootPc = pcOf(root)
  const kind = hasOpen && max <= 4 ? 'open' : barre && barre.finger === 1 && barre.to - barre.from >= 3 ? 'barre' : 'position'
  const position = kind === 'open' || (hasOpen && max <= FRETS_SHOWN) || max <= FRETS_SHOWN - 1 ? 1 : min
  return {
    frets,
    fingers,
    barre,
    level,
    kind,
    /** Casa que dá nome à digitação (pestana ou posição), 0 na posição aberta. */
    fret: kind === 'open' ? 0 : kind === 'barre' ? barre.fret : min,
    position,
    /** Índice da nota do acorde em cada corda (null = corda não tocada). */
    tones: frets.map((f, i) => (f == null ? null : type.semitones.indexOf((OPEN_MIDI[i] + f - rootPc + 120) % 12))),
    midis: frets.map((f, i) => (f == null ? null : OPEN_MIDI[i] + f)),
  }
}

/** Forma móvel transposta para a casa `base` (0 = versão aberta). */
function placeShape(template, base) {
  const open = base === 0 ? template.open : null
  const rel = open?.frets ?? template.frets
  const frets = rel.map((f) => (f == null ? null : f + base))
  const spec = open ? open.barre : template.barre
  const barre = spec ? { fret: base + (spec.offset ?? 0), from: spec.from, to: spec.to, finger: spec.finger ?? 1 } : undefined
  const level = open ? (open.level ?? 1) : Math.min(3, template.level + (base >= 10 ? 1 : 0))
  return { frets, fingers: open ? open.fingers : template.fingers, barre: base === 0 && !open?.barre ? undefined : barre, level }
}

const fits = (v) => {
  const used = v.frets.filter((f) => f != null && f > 0)
  if (used.some((f) => f > MAX_FRET)) return false
  return used.every((f) => f - v.position < FRETS_SHOWN)
}

/** Notas do acorde soletradas a partir da fundamental, em { letter, alter }. */
export function chordNotes(root, typeId) {
  const type = chordTypeById[typeId]
  return spellDegrees(root, type.semitones, type.steps)
}

/**
 * Todas as digitações do acorde, da posição aberta para o agudo.
 * @param {{ letter: number, alter: number }} root
 * @param {string} typeId
 */
export function chordVoicings(root, typeId) {
  const type = chordTypeById[typeId]
  const rootPc = pcOf(root)
  const list = []
  for (const fixed of OPEN_CHORDS[typeId] ?? []) {
    if (fixed.root === rootPc) list.push(voicing(fixed, root, type))
  }
  for (const template of SHAPES[typeId]) {
    const stringPc = OPEN_MIDI[ROOT_STRING[template.shape]] % 12
    let base = (rootPc - stringPc + 12) % 12
    const lowest = Math.min(...template.frets.filter((f) => f != null))
    if (base + lowest < 0 || (base === 0 && template.open === false)) base += 12
    list.push(voicing(placeShape(template, base), root, type))
    if (base === 0) list.push(voicing(placeShape(template, 12), root, type))
  }
  const seen = new Set()
  return list
    .filter(fits)
    .filter((v) => {
      const key = v.frets.join(',')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => (a.kind === 'open') === (b.kind === 'open') ? a.fret - b.fret : a.kind === 'open' ? -1 : 1)
}

/** Cifra das casas: “×–0–2–2–1–0”. */
export const shapeText = (frets) => frets.map((f) => (f == null ? '×' : f)).join('–')

/**
 * Alturas ESCRITAS da digitação para a pauta (uma oitava acima do som real), da grave para a aguda,
 * com a soletração do acorde. Devolve [{ pitch: { step, alter, octave }, tone }].
 */
export function voicingPitches(v, notes) {
  return v.midis
    .map((midi, i) => ({ midi, tone: v.tones[i] }))
    .filter((n) => n.midi != null)
    .map(({ midi, tone }) => {
      const { letter, alter } = notes[tone]
      const written = midi + 12
      const octave = Math.round((written - letterPitchClass(letter) - alter) / 12) - 1
      return { pitch: { step: LETTER_STEPS[letter], alter: alter === 0 ? null : alter, octave }, tone }
    })
}

/** Nota do dicionário (as 12 de `roots`) que soa `semitones` acima da fundamental. */
const rootAbove = (root, semitones) => roots.find((r) => pitchClass(r) === (pcOf(root) + semitones) % 12)

/**
 * Acordes relacionados, por tipo: [semitons acima da fundamental, tipo]. Variações da mesma
 * fundamental e vizinhos funcionais (IV, V, relativa, ii–V–I, resolução do diminuto…).
 */
const RELATED = {
  major: [[0, 'minor'], [0, 'dominant-7'], [0, 'major-7'], [0, 'sus4'], [5, 'major'], [7, 'major'], [9, 'minor']],
  minor: [[0, 'major'], [0, 'minor-7'], [0, 'sus2'], [0, 'sus4'], [3, 'major'], [5, 'minor'], [7, 'dominant-7']],
  'dominant-7': [[0, 'major'], [0, 'sus4'], [0, 'minor-7'], [7, 'minor-7'], [5, 'major'], [5, 'minor']],
  'major-7': [[0, 'major'], [0, 'dominant-7'], [0, 'minor-7'], [2, 'minor-7'], [7, 'dominant-7'], [5, 'major-7']],
  'minor-7': [[0, 'minor'], [0, 'dominant-7'], [0, 'half-diminished'], [5, 'dominant-7'], [10, 'major-7'], [3, 'major-7']],
  diminished: [[0, 'minor'], [0, 'half-diminished'], [1, 'major'], [1, 'minor'], [8, 'dominant-7']],
  augmented: [[0, 'major'], [4, 'augmented'], [8, 'augmented'], [5, 'major'], [5, 'minor']],
  sus2: [[0, 'major'], [0, 'minor'], [0, 'sus4'], [7, 'sus4'], [5, 'major'], [7, 'major']],
  sus4: [[0, 'major'], [0, 'minor'], [0, 'sus2'], [0, 'dominant-7'], [5, 'sus2'], [7, 'major']],
  'half-diminished': [[0, 'diminished'], [0, 'minor-7'], [5, 'dominant-7'], [10, 'minor'], [3, 'minor']],
}

/** @returns {Array<{ root: object, type: string }>} root é uma entrada de `roots` */
export function relatedChords(root, typeId) {
  return RELATED[typeId].map(([semitones, type]) => ({ root: rootAbove(root, semitones), type }))
}

/**
 * Tonalidade do ciclo de quintas em que o acorde mora: maior da própria fundamental para os
 * acordes maiores, menor para os menores; o diminuto é o vii° da maior um semitom acima e o
 * meio-diminuto, o ii° da menor um tom abaixo.
 * @returns {{ tonic: { letter, alter }, mode: 'major'|'minor' }}
 */
export function chordKey(root, typeId) {
  const [semitones, mode] =
    typeId === 'diminished' ? [1, 'major'] : typeId === 'half-diminished' ? [10, 'minor'] : chordTypeById[typeId].lower ? [0, 'minor'] : [0, 'major']
  const pc = (pcOf(root) + semitones) % 12
  const index = circleIndexOfPitch(roots.find((r) => pitchClass(r) === pc), mode)
  return { tonic: circleKeys[index][mode], mode }
}

/** Cifra internacional da fundamental: “C”, “F♯”, “B♭”. */
export const rootSymbol = ({ letter, alter }) => LETTER_STEPS[letter] + (alter > 0 ? '♯' : alter < 0 ? '♭' : '')

/** Cifra completa: “Am”, “F♯m7♭5”. */
export const chordSymbol = (root, typeId) => rootSymbol(root) + chordTypeById[typeId].suffix

/** Total de digitações do dicionário (12 notas × todos os tipos), para o cartão em Ferramentas. */
export const voicingCount = () => roots.reduce((sum, r) => sum + chordTypes.reduce((s, t) => s + chordVoicings(r, t.id).length, 0), 0)
