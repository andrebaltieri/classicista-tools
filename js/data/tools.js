/** Dados das ferramentas (afinador e metrônomo). */

/**
 * Afinações do afinador; o nome vem de `tools.tuner.tunings.<value>` nas mensagens.
 * `strings`: alturas reais das cordas soltas, da 6ª à 1ª (nomes em inglês, `b` = bemol).
 */
export const tunings = [
  { value: 'standard', strings: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { value: 'drop-d', strings: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { value: 'dadgad', strings: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
  { value: 'open-g', strings: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
  { value: 'half-down', strings: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
]

/** Indicações de andamento do metrônomo; `bpm` é o valor aplicado ao escolher. */
export const tempoPresets = [
  { name: 'Largo', range: '40–60', min: 40, max: 65, bpm: 50 },
  { name: 'Adagio', range: '66–76', min: 66, max: 75, bpm: 72 },
  { name: 'Andante', range: '76–108', min: 76, max: 107, bpm: 92 },
  { name: 'Moderato', range: '108–120', min: 108, max: 119, bpm: 114 },
  { name: 'Allegro', range: '120–168', min: 120, max: 167, bpm: 144 },
  { name: 'Presto', range: '168–200', min: 168, max: 240, bpm: 184 },
]

/** Compassos do metrônomo; `beats` = tempos por compasso (no 6/8, cada colcheia é um tempo). */
export const timeSignatures = [
  { value: '2/4', label: '2/4', beats: 2 },
  { value: '3/4', label: '3/4', beats: 3 },
  { value: '4/4', label: '4/4', beats: 4 },
  { value: '6/8', label: '6/8', beats: 6 },
]

/** Subdivisões do tempo; o nome vem de `tools.metronome.subdivisions.<value>` nas mensagens. */
export const subdivisions = ['quarter', 'eighth', 'triplet', 'sixteenth']

/** Sons do metrônomo; o nome vem de `tools.metronome.sounds.<value>` nas mensagens. */
export const metronomeSounds = ['click', 'wood', 'voice']
