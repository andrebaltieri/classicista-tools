/**
 * Pontos de código SMuFL (Bravura) usados no app.
 * https://w3c.github.io/smufl/latest/
 */
export const SMUFL = {
  // Claves
  gClef: '',
  gClef8vb: '', // clave de sol com 8 embaixo (escrita do violão)
  tabClef: '',
  // Fórmulas de compasso (dígitos)
  timeSig: (n) => String(n).split('').map((d) => String.fromCharCode(0xe080 + Number(d))).join(''),
  // Cabeças de nota
  noteheadWhole: '',
  noteheadHalf: '',
  noteheadBlack: '',
  // Notas com haste (texto)
  noteQuarterUp: '',
  noteEighthUp: '',
  note16thUp: '',
  // Figuras isoladas
  metNoteWhole: '',
  metNoteHalfUp: '',
  metNoteQuarterUp: '',
  metNote8thUp: '',
  metNote16thUp: '',
  metNote32ndUp: '',
  augmentationDot: '',
  // Acidentes
  flat: '',
  natural: '',
  sharp: '',
  doubleSharp: '',
  doubleFlat: '',
  // Dinâmica
  dynamicPiano: '',
  dynamicMezzo: '',
  dynamicForte: '',
  // Cordas do violão (número circulado), 1ª a 6ª
  string: (n) => String.fromCharCode(0xe833 + n),
}

const ACCIDENTALS = {
  '♯': SMUFL.sharp,
  '♭': SMUFL.flat,
  '♮': SMUFL.natural,
  '𝄪': SMUFL.doubleSharp,
  '𝄫': SMUFL.doubleFlat,
}

/** Expressão que encontra acidentes Unicode (♯ ♭ ♮ 𝄪 𝄫) num texto. */
export const ACCIDENTAL_RE = /(♯|♭|♮|𝄪|𝄫)/u

/** Converte um acidente Unicode no glifo SMuFL correspondente. */
export function accidentalGlyph(char) {
  return ACCIDENTALS[char] ?? char
}

/** Sinais (treino de leitura): dinâmicas, articulações, ornamentos, repetições. Ids de `tools.reading.signs`. */
export const SIGN_GLYPHS = {
  pp: '',
  p: SMUFL.dynamicPiano,
  mp: '',
  mf: '',
  f: SMUFL.dynamicForte,
  ff: '',
  sfz: '',
  staccato: '',
  accent: '',
  tenuto: '',
  marcato: '',
  fermata: '',
  trill: '',
  turn: '',
  mordent: '',
  appoggiatura: '',
  repeat: '',
  segno: '',
  coda: '',
}
