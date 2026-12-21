import { html, useRef } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { MusicText } from '../ui/index.js'

const R_OUT = 250
const R_MID = 170
const R_IN = 105
const rad = (deg) => (deg * Math.PI) / 180
const pt = (r, deg) => [r * Math.sin(rad(deg)), -r * Math.cos(rad(deg))]
const f2 = (n) => n.toFixed(2)

function sector(r1, r2, a0, a1) {
  const [x0, y0] = pt(r1, a0)
  const [x1, y1] = pt(r1, a1)
  const [x2, y2] = pt(r2, a1)
  const [x3, y3] = pt(r2, a0)
  return `M${f2(x0)},${f2(y0)} A${r1},${r1} 0 0 1 ${f2(x1)},${f2(y1)} L${f2(x2)},${f2(y2)} A${r2},${r2} 0 0 0 ${f2(x3)},${f2(y3)} Z`
}

/**
 * Ciclo de quintas interativo: anel externo maior, interno menor relativa, armadura por fora.
 * A tonalidade escolhida fica cheia; os outros acordes do campo harmônico (vizinhos), em cinza.
 *
 * @param {object} props
 * @param {Array<{ major: string, minor: string, signature: string, majorLabel?: string, minorLabel?: string }>} props.keys
 *        12 tonalidades em ordem do ciclo a partir do topo (Dó, Sol, Ré…); `*Label` são os nomes acessíveis
 * @param {number} props.selected  índice (0–11) da tonalidade
 * @param {'major'|'minor'} [props.mode='major']
 * @param {(sel: { index: number, mode: 'major'|'minor' }) => void} [props.onSelect]
 * @param {string} props.label  aria-label do conjunto (ex.: “Ciclo de quintas: Sol maior”)
 * @param {boolean} [props.showField=true]  destaca os acordes do campo harmônico
 */
export function CircleOfFifths({ keys, selected, mode = 'major', onSelect, label, showField = true, className }) {
  const n = keys.length
  const near = (i) => showField && [n - 1, 0, 1].some((d) => (selected + d) % n === i)
  const sel = keys[selected]
  const svgRef = useRef(null)
  const move = (index) => {
    onSelect?.({ index, mode })
    requestAnimationFrame(() => svgRef.current?.querySelector('[aria-checked="true"]')?.focus())
  }

  const ring = (i, kind) => {
    const isMaj = kind === 'major'
    const isSel = i === selected && mode === kind
    const state = isSel ? 'is-sel' : near(i) ? 'is-field' : null
    const a = i * 30
    const [lx, ly] = pt(isMaj ? 210 : 137, a)
    const k = keys[i]
    const name = isMaj ? k.major : k.minor
    const activate = () => onSelect?.({ index: i, mode: kind })
    return html`<g
      key=${kind}
      class="cf-sector"
      role="radio"
      aria-checked=${isSel}
      aria-label=${(isMaj ? k.majorLabel : k.minorLabel) ?? name}
      tabindex=${isSel ? 0 : -1}
      onClick=${activate}
      onKeyDown=${(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          activate()
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault()
          move((selected + 1) % n)
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault()
          move((selected + n - 1) % n)
        }
      }}
    >
      <path class=${cx('cf-w', `cf-w--${isMaj ? 'maj' : 'min'}`, state)} d=${isMaj ? sector(R_OUT, R_MID, a - 15, a + 15) : sector(R_MID, R_IN, a - 15, a + 15)} />
      <text class=${cx('cf-t', isMaj ? 'cf-t--maj' : 'cf-t--min', state)} x=${lx.toFixed(1)} y=${ly.toFixed(1)}>
        <${MusicText} svg>${name}</${MusicText}>
      </text>
    </g>`
  }

  return html`<div class=${cx('cf-wrap', className)}>
    <svg ref=${svgRef} class="cf-svg" viewBox="-292 -292 584 584" role="radiogroup" aria-label=${label}>
      ${keys.map((k, i) => {
        const [sx, sy] = pt(272, i * 30)
        return html`<g key=${i}>
          ${ring(i, 'major')}
          ${ring(i, 'minor')}
          <text class="cf-t cf-t--sig" x=${sx.toFixed(1)} y=${sy.toFixed(1)} aria-hidden="true">
            <${MusicText} svg>${k.signature}</${MusicText}>
          </text>
        </g>`
      })}
      <circle class="cf-center" r=${R_IN} />
      <g aria-hidden="true">
        <text class="cf-t cf-t--center" x=${0} y=${-6}>
          <${MusicText} svg>${mode === 'major' ? sel.major : sel.minor}</${MusicText}>
        </text>
        <text class="cf-t cf-t--center-sub" x=${0} y=${38}>
          <${MusicText} svg>${sel.signature}</${MusicText}>
        </text>
      </g>
    </svg>
  </div>`
}

/**
 * Legenda do ciclo (quadradinhos “Tonalidade escolhida” / “Acordes do campo harmônico”).
 * @param {{ selectedLabel: Node, fieldLabel: Node }} props
 */
export function CircleLegend({ selectedLabel, fieldLabel, className }) {
  return html`<ul class=${cx('cf-legend caption', className)}>
    <li>
      <span class="cf-sw cf-sw--sel" aria-hidden="true" />
      ${selectedLabel}
    </li>
    <li>
      <span class="cf-sw cf-sw--field" aria-hidden="true" />
      ${fieldLabel}
    </li>
  </ul>`
}
