/**
 * Dicionário de escalas, sem texto: tipos, soletração, graus, posições no braço, pauta e
 * notas para tocar. Os nomes (notas, escalas, descrições) saem das mensagens no idioma da tela.
 * Notas em { letter, alter } (letter 0 = Dó; alter −2…2), como em theory.js.
 */
import { circleKeys, LETTER_STEPS, pitchClass, spellDegrees } from './theory.js'

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10]

/**
 * Tipos de escala. `id` vai na URL (?scale=natural-minor); `steps` = salto de letra de cada grau
 * (as pentatônicas pulam letras); `key` = tonalidade do ciclo de quintas com a mesma tônica, e
 * `parent` = distância (em semitons) até a tônica da escala maior de onde sai o modo;
 * `signature` = usa a armadura da tonalidade na pauta; `descending` = notas da descida, quando
 * diferem (menor melódica); `lower` = nota em minúscula no alemão (a-Moll).
 */
export const scaleTypes = [
  { id: 'major', semitones: MAJOR, key: 'major', signature: true },
  { id: 'natural-minor', semitones: NATURAL_MINOR, key: 'minor', signature: true, lower: true },
  { id: 'harmonic-minor', semitones: [0, 2, 3, 5, 7, 8, 11], key: 'minor', lower: true },
  { id: 'melodic-minor', semitones: [0, 2, 3, 5, 7, 9, 11], descending: NATURAL_MINOR, key: 'minor', lower: true },
  { id: 'major-pentatonic', semitones: [0, 2, 4, 7, 9], steps: [0, 1, 2, 4, 5], key: 'major' },
  { id: 'minor-pentatonic', semitones: [0, 3, 5, 7, 10], steps: [0, 2, 3, 4, 6], key: 'minor', lower: true },
  { id: 'dorian', semitones: [0, 2, 3, 5, 7, 9, 10], parent: 2 },
  { id: 'phrygian', semitones: [0, 1, 3, 5, 7, 8, 10], parent: 4 },
  { id: 'lydian', semitones: [0, 2, 4, 6, 7, 9, 11], parent: 5 },
  { id: 'mixolydian', semitones: [0, 2, 4, 5, 7, 9, 10], parent: 7 },
  { id: 'locrian', semitones: [0, 1, 3, 5, 6, 8, 10], parent: 11 },
].map((type) => ({ ...type, steps: type.steps ?? type.semitones.map((_, i) => i) }))

export const scaleTypeById = Object.fromEntries(scaleTypes.map((t) => [t.id, t]))

/** Grupos de chips na escolha da escala (títulos em `tools.scales.groups.<id>`). */
export const scaleGroups = [
  { id: 'major-minor', scales: ['major', 'natural-minor', 'harmonic-minor', 'melodic-minor'] },
  { id: 'pentatonic', scales: ['major-pentatonic', 'minor-pentatonic'] },
  { id: 'modes', scales: ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'] },
]

const ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }

/** Notas da escala (sem a oitava), soletradas a partir da tônica: uma letra por grau. */
export function scaleNotes(root, typeId) {
  const type = scaleTypeById[typeId]
  return spellDegrees(root, type.semitones, type.steps)
}

/** Graus em relação à escala maior, como numa fórmula: “1 2 ♭3 4 5 ♭6 ♭7”. */
export function scaleDegrees(typeId) {
  const type = scaleTypeById[typeId]
  return type.steps.map((step, i) => `${ACC[type.semitones[i] - MAJOR[step]]}${step + 1}`)
}

/** Distância em semitons entre cada nota e a seguinte, até a oitava (1 = semitom, 2 = tom, 3 = tom e meio). */
export function scaleSteps(typeId) {
  const semis = [...scaleTypeById[typeId].semitones, 12]
  return semis.slice(1).map((st, i) => st - semis[i])
}

/** Classe de altura das cordas soltas, da 1ª (Mi agudo) à 6ª. */
const OPEN_PC = [null, 4, 11, 7, 2, 9, 4]
export const BOARD_FRETS = 12

/**
 * As duas posições de quatro casas que o dicionário oferece para uma tônica, em ordem de casa:
 * `sixth` com a tônica na 6ª corda (dedo 2) e `fifth` com a tônica na 5ª corda (dedo 4), cinco
 * casas acima, ou abaixo quando não cabe nas 12 casas. Para Sol: posição II e posição VII.
 * A tônica fica sempre dentro da posição (às vezes com outro dedo, perto das pontas do braço).
 * Na posição I, as cordas soltas também contam como dentro da posição.
 * @returns {Array<{ id: 'sixth'|'fifth', from: number, to: number }>}
 */
export function scalePositions(root) {
  const onSixth = (pitchClass(root) - OPEN_PC[6] + 12) % 12
  const sixth = Math.min(Math.max(1, onSixth - 1), BOARD_FRETS - 3) // Mi♭: tônica na casa 11, posição IX
  let fifth = sixth + 5
  if (fifth + 3 > BOARD_FRETS) fifth = Math.max(1, sixth - 5)
  return [
    { id: 'sixth', from: sixth, to: sixth + 3 },
    { id: 'fifth', from: fifth, to: fifth + 3 },
  ].sort((a, b) => a.from - b.from)
}

/**
 * Notas da escala no braço (casas 0–12), com o índice do grau e se ficam fora da posição.
 * @param {{ from: number, to: number }} [position]
 * @returns {Array<{ string: number, fret: number, index: number, out: boolean }>}
 */
export function fretboardNotes(root, typeId, position) {
  const { semitones } = scaleTypeById[typeId]
  const tonicPc = pitchClass(root)
  const inside = (fret) => !position || (fret >= position.from && fret <= position.to) || (position.from === 1 && fret === 0)
  const notes = []
  for (let string = 1; string <= 6; string += 1) {
    for (let fret = 0; fret <= BOARD_FRETS; fret += 1) {
      const index = semitones.indexOf((OPEN_PC[string] + fret - tonicPc + 24) % 12)
      if (index !== -1) notes.push({ string, fret, index, out: !inside(fret) })
    }
  }
  return notes
}

/** Armaduras (alturas escritas na clave de sol), na ordem dos sustenidos e dos bemóis. */
const SHARP_POS = ['F#5', 'C#5', 'G#5', 'D#5', 'A#4', 'E#5', 'B#4']
const FLAT_POS = ['Bb4', 'Eb5', 'Ab4', 'Db5', 'Gb4', 'Cb5', 'Fb4']

/**
 * Pauta da escala subindo, da tônica à oitava (alturas escritas, a partir da 4ª oitava).
 * Maior e menor natural usam armadura (os próprios acidentes da escala, inclusive Dó♯ maior com
 * 7♯ e Mi♭ menor com 6♭); as outras escalas levam os acidentes nas notas.
 * @returns {{ keySignature: string[], events: Array<{ pitch: object, note: object, index: number }> }}
 */
export function scaleStaff(root, typeId) {
  const type = scaleTypeById[typeId]
  const notes = [...scaleNotes(root, typeId), root]
  const altered = notes.slice(0, -1).filter((n) => n.alter !== 0)
  const sharps = altered.every((n) => n.alter === 1)
  const flats = altered.every((n) => n.alter === -1)
  const useSignature = type.signature && (sharps || flats)
  const keySignature = useSignature ? (sharps ? SHARP_POS : FLAT_POS).slice(0, altered.length) : []
  let octave = 4
  const events = notes.map((note, i) => {
    if (i > 0 && note.letter <= notes[i - 1].letter) octave += 1
    const alter = useSignature || note.alter === 0 ? null : note.alter
    return { pitch: { step: LETTER_STEPS[note.letter], octave, alter }, note, index: i }
  })
  return { keySignature, events }
}

/**
 * Notas para ouvir a escala subindo uma oitava e descendo, no registro do violão (tônica entre
 * Mi2 e Ré♯3). A menor melódica desce como menor natural. `box` é a posição na sequência
 * mostrada (0 = tônica … n = oitava), para destacar a nota que soa.
 * @returns {Array<{ midi: number, box: number }>}
 */
export function scalePlayback(root, typeId) {
  const type = scaleTypeById[typeId]
  const base = 40 + ((pitchClass(root) - 4 + 12) % 12)
  const up = [...type.semitones, 12].map((st, box) => ({ midi: base + st, box }))
  const down = [...(type.descending ?? type.semitones)]
    .map((st, box) => ({ midi: base + st, box }))
    .reverse()
  return [...up, ...down]
}

/**
 * Tonalidade do ciclo de quintas ligada à escala, para ver o campo harmônico: a maior ou a
 * menor da mesma tônica, ou, nos modos, a escala maior de onde o modo sai (Ré dórico → Dó maior).
 * Usa a grafia do ciclo (Ré♭ maior para Dó♯).
 * @returns {{ tonic: { letter: number, alter: number }, mode: 'major'|'minor' }}
 */
export function scaleKey(root, typeId) {
  const type = scaleTypeById[typeId]
  const mode = type.key ?? 'major'
  const pc = (pitchClass(root) - (type.parent ?? 0) + 12) % 12
  const k = circleKeys.find((key) => pitchClass(key[mode]) === pc)
  return { tonic: k[mode], mode }
}
