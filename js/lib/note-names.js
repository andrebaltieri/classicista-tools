/**
 * Nomes de notas, tonalidades e acordes no idioma da interface, a partir de { letter, alter }
 * (letter 0 = Dó … 6 = Si; alter −2…2). Os textos de cada idioma vêm das mensagens
 * (`music.notes`, `music.keys`, `music.chords`); os acidentes saem como ♯ ♭ 𝄪 𝄫 Unicode,
 * que o <MusicText> troca pelos glifos Bravura.
 *
 * O alemão tem sistema próprio (sem sinais): H = Si, B = Si♭, sustenido vira “-is” (Fis),
 * bemol vira “-es”/“-s” (Des, Es, As), e acordes/tonalidades menores vão em minúscula (e-Moll, fis°).
 */
import { LETTER_STEPS } from '../data/theory.js'

const ACCIDENTALS = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }

function germanNote(step, alter) {
  if (alter === 0) return step === 'B' ? 'H' : step
  if (alter > 0) return (step === 'B' ? 'H' : step) + 'is'.repeat(alter)
  if (step === 'B') return alter === -1 ? 'B' : 'Heses'
  const flat = step === 'E' || step === 'A' ? `${step}s` : `${step}es`
  return alter === -1 ? flat : `${flat}es`
}

/**
 * Funções de nome presas a um idioma.
 * @param {(key: string, vars?: object) => string} t  de useI18n()
 * @param {string} language
 */
export function noteNames(t, language) {
  const german = language === 'de'

  /** Nota: “Fá♯”, “F♯”, “Fis”. */
  const note = ({ letter, alter }) => {
    const step = LETTER_STEPS[letter]
    return german ? germanNote(step, alter) : t(`music.notes.${step}`) + ACCIDENTALS[alter]
  }

  /** Nota com minúscula no alemão (tonalidades e acordes menores). */
  const minorNote = (n) => (german ? note(n).toLowerCase() : note(n))

  /** Tonalidade por extenso: “Sol maior”, “G major”, “e-Moll”. */
  const key = (tonic, mode) => t(`music.keys.${mode}`, { note: mode === 'minor' ? minorNote(tonic) : note(tonic) })

  /** Cifra do acorde: “Lá m”, “Am”, “a”; “Fá♯ dim”, “F♯dim”, “fis°”. */
  const chord = (root, quality) => t(`music.chords.${quality}`, { note: quality === 'major' ? note(root) : minorNote(root) })

  return { note, minorNote, key, chord }
}
