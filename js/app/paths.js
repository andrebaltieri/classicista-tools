/** Endereços das telas. Cada ferramenta é um arquivo HTML; use sempre estas constantes e funções. */
export const paths = {
  tools: 'index.html',
  tuner: 'tuner.html',
  metronome: 'metronome.html',
  fifths: 'circle-of-fifths.html',
  /** Ciclo de quintas numa tonalidade: key é slug da tônica (“e-flat”), mode “major” ou “minor”. */
  fifthsOf: (key, mode) => `circle-of-fifths.html?key=${key}&mode=${mode}`,
  chords: 'chords.html',
  /** Dicionário de acordes já num acorde: root é slug de nota (“f-sharp”), type o id do tipo (“minor-7”). */
  chordsOf: (root, type) => `chords.html?root=${root}&type=${type}`,
  scales: 'scales.html',
  /** Dicionário de escalas já numa tônica e escala: root é slug de nota (“f-sharp”), scale o id (“natural-minor”). */
  scalesOf: (root, scale) => `scales.html?root=${root}&scale=${scale}`,
  ear: 'ear-training.html',
  reading: 'reading.html',
  fretboard: 'fretboard.html',
}
