import { html } from '../../view.js'
import { ACCIDENTAL_RE, accidentalGlyph } from '../../lib/smufl.js'

/**
 * Texto com acidentes musicais: troca ♯ ♭ ♮ 𝄪 𝄫 pelos glifos Bravura Text (.acc),
 * mantendo o caractere Unicode para leitores de tela via aria-label no conjunto.
 * Ex.: <MusicText>F♯m7</MusicText>, <MusicText svg>B♭</MusicText> dentro de <text>.
 *
 * @param {object} props
 * @param {string} props.children  texto simples
 * @param {boolean} [props.svg]    usa <tspan> (para dentro de <text> em SVG)
 */
export function MusicText({ children, svg }) {
  if (typeof children !== 'string' || !ACCIDENTAL_RE.test(children)) return children
  const parts = children.split(ACCIDENTAL_RE)
  const Tag = svg ? 'tspan' : 'span'
  return parts.map((part, i) =>
    i % 2 === 1 ? html`<${Tag} key=${i} className="acc">
      ${accidentalGlyph(part)}
    </${Tag}>` : (
      part
    ),
  )
}
