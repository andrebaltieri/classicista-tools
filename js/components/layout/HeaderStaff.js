import { html } from '../../view.js'
import { SMUFL } from '../../lib/smufl.js'

const TOP = 30 // y da 1ª linha (a de cima)
const BOTTOM = TOP + 40
const WIDTH = 536
const HEAD_W = 11.8 // largura da cabeça preta (E0A4) em 40 px

/** Compassos do desenho: x do centro da nota e graus acima da linha de baixo (0 = Mi4). */
const NOTES = [
  [93, 0], [126, 2], [160, 4], [194, 7],
  [242, 5], [275, 4], [309, 3], [342, 1],
  [390, 2], [423, 4], [458, 6], [491, 8],
]
const BARLINES = [218, 366]

/** Pauta decorativa ao lado do título das telas. */
export function HeaderStaff() {
  return html`<svg class="app-main__staff" viewBox=${`0 0 ${WIDTH} 100`} width=${WIDTH} height=${100} aria-hidden="true">
    <g class="app-main__staff-lines">
      ${[0, 10, 20, 30, 40].map((dy) => html`<line key=${dy} x1=${0} x2=${WIDTH} y1=${TOP + dy} y2=${TOP + dy} />`)}
    </g>
    <text x=${6} y=${BOTTOM - 10}>${SMUFL.gClef}</text>
    <text x=${44} y=${TOP + 10}>${SMUFL.timeSig(4)}</text>
    <text x=${44} y=${TOP + 30}>${SMUFL.timeSig(4)}</text>
    ${NOTES.map(([x, step]) => {
      const y = BOTTOM - step * 5
      const up = step < 4
      const left = x - HEAD_W / 2
      const stemX = up ? left + HEAD_W - 0.6 : left + 0.6
      return html`<g key=${x}>
        <text x=${left} y=${y}>${SMUFL.noteheadBlack}</text>
        <line x1=${stemX} x2=${stemX} y1=${up ? y - 2 : y + 2} y2=${up ? y - 35 : y + 35} />
      </g>`
    })}
    ${BARLINES.map((x) => html`<line key=${x} x1=${x} x2=${x} y1=${TOP} y2=${BOTTOM} />`)}
    <line x1=${WIDTH - 8.5} x2=${WIDTH - 8.5} y1=${TOP} y2=${BOTTOM} />
    <rect x=${WIDTH - 5} y=${TOP - 0.5} width=${5} height=${41} />
  </svg>`
}
