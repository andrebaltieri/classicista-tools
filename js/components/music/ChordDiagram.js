import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { toRoman } from '../../lib/music.js'
import { MusicText } from '../ui/index.js'

const STRING_X = (i) => 24 + 21 * i // i = 0 é a 6ª corda (grave), à esquerda
const FRET_Y = (k) => 44 + 30 * k
const FRETS_SHOWN = 5

/**
 * Diagrama de acorde (6 cordas × 5 casas), gerado a partir da digitação.
 * Arrays têm 6 posições, da 6ª corda (grave) à 1ª (aguda).
 *
 * @param {object} props
 * @param {Array<number|null|'x'>} props.frets  casa absoluta; 0 = solta; null ou 'x' = não tocar
 * @param {Array<number|null>} [props.fingers] dedo (1–4) de cada corda pressionada
 * @param {{ fret: number, from: number, to: number, finger?: number }} [props.barre]
 *        pestana: casa absoluta e cordas de/até em índice 0–5 (0 = 6ª corda)
 * @param {number} [props.position=1]  primeira casa desenhada; 1 = posição aberta (pestana do braço grossa)
 * @param {string[]} [props.notes]     nome da nota embaixo de cada corda (“Lá”, “Dó♯”)
 * @param {string[]} [props.intervals] intervalo embaixo de cada corda (“1”, “♭3”)
 * @param {string} props.label  aria-label (ex.: “Am, Posição aberta”)
 */
export function ChordDiagram({ frets, fingers = [], barre, position = 1, notes = [], intervals = [], label, className }) {
  const rel = (f) => f - position + 1 // 1..5
  const underBarre = (i, f) => barre && f === barre.fret && i >= barre.from && i <= barre.to

  return html`<svg class=${cx('cd-svg', className)} viewBox="0 0 150 240" role="img" aria-label=${label}>
    ${Array.from({ length: FRETS_SHOWN + 1 }, (_, k) => html`<line key=${k} class="cd-fret" x1=${24} y1=${FRET_Y(k)} x2=${129} y2=${FRET_Y(k)} stroke-width=${k === 0 && position === 1 ? 4 : 1} />`)}
    ${Array.from({ length: 6 }, (_, i) => html`<line key=${i} class="cd-string" x1=${STRING_X(i)} y1=${44} x2=${STRING_X(i)} y2=${194} />`)}
    ${position > 1 && html`<text class="cd-pos" x=${14} y=${59}>
      ${toRoman(position)}
    </text>`}
    ${barre && html`
      <rect class="cd-barre" x=${STRING_X(barre.from) - 8} y=${FRET_Y(rel(barre.fret) - 1) + 7} width=${STRING_X(barre.to) - STRING_X(barre.from) + 16} height=${16} />
      ${barre.finger != null && html`<text class="cd-finger" x=${STRING_X(barre.from)} y=${FRET_Y(rel(barre.fret) - 1) + 15}>
        ${barre.finger}
      </text>`}
    `}
    ${frets.map((f, i) => {
      const x = STRING_X(i)
      let mark = null
      if (f == null || f === 'x') {
        mark = html`<text class="cd-mark" x=${x} y=${30}>
          ×
        </text>`
      } else if (f === 0) {
        mark = html`<rect class="cd-open" x=${x - 5} y=${25} width=${10} height=${10} />`
      } else if (!underBarre(i, f)) {
        const y = FRET_Y(rel(f) - 1) + 6
        mark = html`
          <rect class="cd-dot" x=${x - 9} y=${y} width=${18} height=${18} />
          ${fingers[i] != null && html`<text class="cd-finger" x=${x} y=${y + 9}>
            ${fingers[i]}
          </text>`}
        `
      }
      return html`<g key=${i}>
        ${mark}
        ${notes[i] && html`<text class="cd-note" x=${x} y=${214}>
          <${MusicText} svg>${notes[i]}</${MusicText}>
        </text>`}
        ${intervals[i] && html`<text class="cd-int" x=${x} y=${230}>
          <${MusicText} svg>${intervals[i]}</${MusicText}>
        </text>`}
      </g>`
    })}
  </svg>`
}
