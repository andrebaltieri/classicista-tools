/**
 * Teoria musical para as consultas (ciclo de quintas, acordes, escalas), sem texto: notas em
 * { letter, alter } (letter 0 = Dó; alter −2…2). Os nomes no idioma da tela saem de
 * js/lib/note-names.js; escalas do dicionário em js/data/scales.js.
 */

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10]

/** As 12 tonalidades do ciclo, a partir de Dó (topo), no sentido horário. */
const CIRCLE = [
  { major: { letter: 0, alter: 0 }, minor: { letter: 5, alter: 0 }, count: 0, sign: '' },
  { major: { letter: 4, alter: 0 }, minor: { letter: 2, alter: 0 }, count: 1, sign: '♯' },
  { major: { letter: 1, alter: 0 }, minor: { letter: 6, alter: 0 }, count: 2, sign: '♯' },
  { major: { letter: 5, alter: 0 }, minor: { letter: 3, alter: 1 }, count: 3, sign: '♯' },
  { major: { letter: 2, alter: 0 }, minor: { letter: 0, alter: 1 }, count: 4, sign: '♯' },
  { major: { letter: 6, alter: 0 }, minor: { letter: 4, alter: 1 }, count: 5, sign: '♯' },
  { major: { letter: 3, alter: 1 }, minor: { letter: 1, alter: 1 }, count: 6, sign: '♯' },
  { major: { letter: 1, alter: -1 }, minor: { letter: 6, alter: -1 }, count: 5, sign: '♭' },
  { major: { letter: 5, alter: -1 }, minor: { letter: 3, alter: 0 }, count: 4, sign: '♭' },
  { major: { letter: 2, alter: -1 }, minor: { letter: 0, alter: 0 }, count: 3, sign: '♭' },
  { major: { letter: 6, alter: -1 }, minor: { letter: 4, alter: 0 }, count: 2, sign: '♭' },
  { major: { letter: 3, alter: 0 }, minor: { letter: 1, alter: 0 }, count: 1, sign: '♭' },
]

/** Ordem dos sustenidos (Fá Dó Sol Ré Lá Mi Si) e dos bemóis (Si Mi Lá Ré Sol Dó Fá), em letra/alteração. */
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6].map((letter) => ({ letter, alter: 1 }))
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3].map((letter) => ({ letter, alter: -1 }))

/** Letras em inglês (0 = C), para chaves de mensagem (`music.notes.C`) e slugs de URL. */
export const LETTER_STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

/** Slug da nota para URLs, sempre em inglês: “g”, “f-sharp”, “b-flat”. */
export function noteSlug({ letter, alter }) {
  return LETTER_STEPS[letter].toLowerCase() + (alter > 0 ? '-sharp' : alter < 0 ? '-flat' : '')
}

/** Lê um slug de nota (“f-sharp”) em { letter, alter }; null se inválido. */
export function parseNoteSlug(slug) {
  const m = /^([a-g])(-sharp|-flat)?$/.exec(slug ?? '')
  if (!m) return null
  return { letter: LETTER_STEPS.indexOf(m[1].toUpperCase()), alter: m[2] === '-sharp' ? 1 : m[2] === '-flat' ? -1 : 0 }
}

/** Classe de altura (0 = Dó … 11 = Si) de uma nota em letra/alteração. */
export function pitchClass({ letter, alter }) {
  return (((LETTER_PC[letter] + alter) % 12) + 12) % 12
}

/** Classe de altura (0–11) da letra natural (0 = Dó). */
export const letterPitchClass = (letter) => LETTER_PC[letter]

/**
 * Soletra uma escala ou acorde em letra/alteração (como spellScale, mas sem nomes).
 * @param {number[]} [steps] salto de letra de cada nota (padrão 0, 1, 2…; acordes usam 0, 2, 4…)
 */
export function spellDegrees(tonic, semitones, steps) {
  const tonicPc = LETTER_PC[tonic.letter] + tonic.alter
  return semitones.map((st, i) => {
    const letter = (tonic.letter + (steps ? steps[i] : i)) % 7
    let alter = (((tonicPc + st - LETTER_PC[letter]) % 12) + 12) % 12
    if (alter > 6) alter -= 12
    return { letter, alter }
  })
}

/** Qualidade do acorde de cada grau do campo harmônico. */
const DEGREE_QUALITY = {
  major: ['major', 'minor', 'minor', 'major', 'major', 'minor', 'dim'],
  minor: ['minor', 'dim', 'major', 'minor', 'minor', 'major', 'major'],
}
const DEGREE_ROMAN = {
  major: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'],
  minor: ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'],
}

/**
 * As 12 tonalidades do ciclo, sem texto (os nomes saem de js/lib/note-names.js no idioma da tela).
 * `major`/`minor` são as tônicas; `signature` é a armadura curta (“0”, “3♯”, “2♭”).
 */
export const circleKeys = CIRCLE.map((k) => ({
  major: k.major,
  minor: k.minor,
  count: k.count,
  sign: k.sign,
  signature: k.count === 0 ? '0' : `${k.count}${k.sign}`,
}))

/** Tonalidade do ciclo cuja tônica (no modo dado) soa igual à nota: Ré♭ maior para Dó♯, Ré♯ menor para Mi♭. */
export function circleIndexOfPitch(note, mode) {
  return circleKeys.findIndex((k) => pitchClass(k[mode]) === pitchClass(note))
}

/** Acha a tonalidade pelo slug da tônica no modo dado (“?key=f-sharp&mode=minor”); −1 se não houver. */
export function circleIndexOf(slug, mode) {
  return circleKeys.findIndex((k) => noteSlug(k[mode]) === slug)
}

/**
 * Tudo o que a coluna lateral do ciclo mostra para uma tonalidade, sem texto.
 * @param {number} index  0–11 no ciclo
 * @param {'major'|'minor'} mode
 * @returns {{ tonic, relative, accidentals, scale, degrees, prev, next }}
 *          notas em { letter, alter }; `scale` são os 7 graus; `degrees` os acordes do campo harmônico
 */
export function keyData(index, mode) {
  const k = circleKeys[index]
  const other = mode === 'major' ? 'minor' : 'major'
  const tonic = k[mode]
  const scale = spellDegrees(tonic, mode === 'major' ? MAJOR : NATURAL_MINOR)
  return {
    tonic,
    relative: k[other],
    accidentals: (k.sign === '♯' ? SHARP_ORDER : FLAT_ORDER).slice(0, k.count),
    sign: k.sign,
    scale,
    degrees: scale.map((root, i) => ({
      degree: i + 1,
      roman: DEGREE_ROMAN[mode][i],
      root,
      quality: DEGREE_QUALITY[mode][i],
      tonic: i === 0,
    })),
    prev: circleKeys[(index + 11) % 12][mode],
    next: circleKeys[(index + 1) % 12][mode],
  }
}

/**
 * Alturas MIDI para tocar a escala no registro do violão: sobe uma oitava e volta (15 notas).
 * A tônica fica entre Mi2 e Ré♯3, para a escala inteira caber nas cordas.
 */
export function scaleMidis(index, mode) {
  const tonicPc = pitchClass(circleKeys[index][mode])
  const base = 36 + tonicPc + (tonicPc < 4 ? 12 : 0) // Dó2 = 36; abaixo de Mi sobe uma oitava
  const up = [...(mode === 'major' ? MAJOR : NATURAL_MINOR), 12].map((st) => base + st)
  return [...up, ...up.slice(0, -1).reverse()]
}

/** As 12 notas do dicionário de acordes e escalas: nome, cifra e soletração. */
export const roots = [
  { value: 'C', label: 'Dó', letter: 0, alter: 0 },
  { value: 'C#', label: 'Dó♯', letter: 0, alter: 1 },
  { value: 'D', label: 'Ré', letter: 1, alter: 0 },
  { value: 'Eb', label: 'Mi♭', letter: 2, alter: -1 },
  { value: 'E', label: 'Mi', letter: 2, alter: 0 },
  { value: 'F', label: 'Fá', letter: 3, alter: 0 },
  { value: 'F#', label: 'Fá♯', letter: 3, alter: 1 },
  { value: 'G', label: 'Sol', letter: 4, alter: 0 },
  { value: 'Ab', label: 'Lá♭', letter: 5, alter: -1 },
  { value: 'A', label: 'Lá', letter: 5, alter: 0 },
  { value: 'Bb', label: 'Si♭', letter: 6, alter: -1 },
  { value: 'B', label: 'Si', letter: 6, alter: 0 },
]
