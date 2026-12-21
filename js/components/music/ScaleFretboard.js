import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { FRET_INLAYS } from '../../lib/music.js'
import { MusicText } from '../ui/index.js'

const NUT_X = 102
const FRET_W = 58
const STRING_Y = (s) => 24 + 30 * (s - 1) // 1ª corda (aguda) em cima
const fretX = (k) => NUT_X + FRET_W * k
const noteX = (f) => NUT_X + FRET_W * (f - 0.5) // casa 0 fica à esquerda da pestana do braço

/**
 * Braço horizontal com as notas de uma escala (nome + grau).
 *
 * @param {object} props
 * @param {Array<{ string: number, fret: number, name: string, degree?: string|number, tonic?: boolean, out?: boolean, active?: boolean }>} props.notes
 *        corda 1–6 (1 = Mi aguda), casa 0 = solta; `out` = fora da posição destacada;
 *        `active` = nota que está soando (ganha um contorno)
 * @param {number} [props.frets=12]
 * @param {{ from: number, to: number }} [props.position] casas da posição destacada (faixa de fundo)
 * @param {number[]} [props.inlays] casas com marcação e número embaixo
 * @param {string} props.label  aria-label (ex.: “Sol maior, Posição II”)
 */
export function ScaleFretboard({ notes, frets = 12, position, inlays = FRET_INLAYS, label, className }) {
  const end = fretX(frets)
  return html`<svg class=${cx('sc-svg', className)} viewBox=${`0 0 ${end + 16} 218`} role="img" aria-label=${label}>
    ${position && html`<rect class="sc-pos" x=${fretX(position.from - 1)} y=${10} width=${FRET_W * (position.to - position.from + 1)} height=${178} />`}
    ${[1, 2, 3, 4, 5, 6].map((s) => html`<line key=${s} class="sc-string" x1=${NUT_X} y1=${STRING_Y(s)} x2=${end} y2=${STRING_Y(s)} />`)}
    ${Array.from({ length: frets + 1 }, (_, k) => html`<line key=${k} class="sc-fret" x1=${fretX(k)} y1=${24} x2=${fretX(k)} y2=${174} stroke-width=${k === 0 ? 4 : 1} />`)}
    ${inlays
      .filter((f) => f <= frets)
      .map((f) => html`<g key=${f}>
        <text class="sc-fnum" x=${noteX(f)} y=${204}>
          ${f}
        </text>
        <rect class="sc-inlay" x=${noteX(f) - 3} y=${186} width=${6} height=${6} />
      </g>`)}
    ${notes.map((n, i) => {
      const x = noteX(n.fret)
      const y = STRING_Y(n.string)
      const state = cx(n.tonic && 'is-tonic', n.out && 'is-out')
      return html`<g key=${i}>
        ${n.active && html`<rect class="sc-ring" x=${x - 25} y=${y - 14} width=${50} height=${28} />`}
        <rect class=${cx('sc-note', state)} x=${x - 21} y=${y - 11} width=${42} height=${22} />
        <text class=${cx('sc-deg', state)} x=${x} y=${y}>
          <${MusicText} svg>${n.name}</${MusicText}>
          ${n.degree != null && html`<tspan class=${cx('sc-deg__n', !n.name && 'sc-deg__n--solo')} dx=${n.name ? 3 : 0}>
            <${MusicText} svg>${String(n.degree)}</${MusicText}>
          </tspan>`}
        </text>
      </g>`
    })}
  </svg>`
}

/**
 * Moldura do braço: título, controles (posição, exibir) e rolagem horizontal.
 *
 * @param {object} props
 * @param {Node} props.title
 * @param {Node} [props.controls]
 */
export function FretboardBox({ title, titleAs: Title = 'h3', controls, className, children }) {
  return html`<div class=${cx('sc-board', className)}>
    <div class="sc-board__bar">
      <${Title} className="subheading">${title}</${Title}>
      ${controls && html`<div class="sc-board__ctrls">${controls}</div>`}
    </div>
    <div class="sc-board__scroll">${children}</div>
  </div>`
}
