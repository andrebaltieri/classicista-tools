import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { SMUFL } from '../../lib/smufl.js'
import { accidentalFor, diatonicIndex, ledgerSteps, parsePitch, staffY } from '../../lib/music.js'
import { Checkbox, MusicText } from '../ui/index.js'

const BOTTOM = 80 // y da 5ª linha
const HEAD_W = 16.9 // largura da semibreve (E0A2) em 40 px
const HEADS = { whole: SMUFL.noteheadWhole, half: SMUFL.noteheadHalf, black: SMUFL.noteheadBlack, diamond: '\uE0D8' }
const ACC_W = 11 // largura de uma coluna de acidentes

/**
 * Arranjo de um acorde: cabeças a uma segunda da vizinha vão para a direita (alternando, de baixo
 * para cima) e acidentes que ficariam a menos de uma sexta um do outro vão para colunas à esquerda.
 * @returns {{ shifted: boolean[], column: number[] }} por índice de `pitches`
 */
function chordLayout(pitches) {
  const items = pitches.map((p, j) => ({ j, idx: diatonicIndex(p), acc: parsePitch(p).alter != null })).sort((a, b) => a.idx - b.idx)
  const shifted = []
  let prev = null
  for (const it of items) {
    shifted[it.j] = !!prev && it.idx - prev.idx === 1 && !shifted[prev.j]
    prev = it
  }
  const column = []
  const columns = []
  for (const it of [...items].reverse()) {
    if (!it.acc) continue
    let c = columns.findIndex((col) => col.every((idx) => Math.abs(idx - it.idx) >= 6))
    if (c < 0) c = columns.push([]) - 1
    columns[c].push(it.idx)
    column[it.j] = c
  }
  return { shifted, column }
}

/**
 * Pentagrama em clave de sol com 8 (violão), gerado a partir de dados.
 * Cada evento é uma nota ou um acorde (várias alturas empilhadas) numa coluna.
 *
 * @param {object} props
 * @param {Array<{
 *   pitches?: Array<string|object>, pitch?: string|object,
 *   names?: string[], name?: string,
 *   label?: string, sublabel?: string,
 *   head?: 'whole'|'half'|'black'|'diamond', highlight?: boolean
 * }>} props.events  alturas ESCRITAS ("G4", "F#5"); `names` aparecem ao lado das notas quando showNames
 * @param {string} props.label  aria-label do desenho
 * @param {boolean} [props.showNames]
 * @param {Array<string|object>} [props.keySignature] alturas dos acidentes da armadura (ex.: ['F#5'])
 * @param {number} [props.firstX=100]  centro do primeiro evento
 * @param {number} [props.spacing=58]  distância entre eventos
 * @param {number} [props.width]  comprimento das linhas (padrão: depois do último evento)
 * @param {'single'|'final'|'none'} [props.barline='single']
 * @param {boolean} [props.fit]  altura fixa responsiva (treino de leitura) em vez de largura 100%
 * @param {string} [props.viewBox] força a área visível
 * @param {Node} [props.children] desenho extra dentro do SVG (dinâmicas, marcas)
 */
export function Staff({ events, label, showNames, keySignature = [], firstX = 100, spacing = 58, width, barline = 'single', fit, viewBox, className, children }) {
  const lastX = firstX + spacing * Math.max(0, events.length - 1)
  const W = width ?? Math.round(lastX + spacing / 2 + 8)

  const pitchesOf = (ev) => ev.pitches ?? (ev.pitch != null ? [ev.pitch] : [])
  const ys = events.flatMap((ev) => pitchesOf(ev).map((p) => staffY(p, BOTTOM)))
  const minY = Math.min(40, ...ys)
  const maxY = Math.max(80, ...ys)
  const hasLabel = events.some((ev) => ev.label)
  const hasSub = events.some((ev) => ev.sublabel)

  const drawn = events.map((ev, i) => {
    const cxNote = firstX + spacing * i
    const gx = cxNote - HEAD_W / 2
    const pitches = pitchesOf(ev)
    const names = ev.names ?? (ev.name != null ? [ev.name] : [])
    const { shifted, column } = chordLayout(pitches)
    const anyShift = shifted.some(Boolean)
    const heads = pitches.map((p, j) => {
      const y = staffY(p, BOTTOM)
      const acc = accidentalFor(parsePitch(p).alter)
      const hx = gx + (shifted[j] ? HEAD_W - 1.5 : 0)
      return html`<g key=${j}>
        ${acc && html`<text class="st-glyph" x=${gx - 12 - (column[j] ?? 0) * ACC_W} y=${y}>
          ${acc}
        </text>`}
        <text class="st-glyph" x=${hx} y=${y}>
          ${HEADS[ev.head ?? 'whole']}
        </text>
        ${names[j] && html`<text class="st-name" x=${gx + HEAD_W * (anyShift ? 2 : 1) + 4} y=${y}>
          <${MusicText} svg>${names[j]}</${MusicText}>
        </text>`}
      </g>`
    })
    return html`<g key=${i}>
      ${ev.highlight && html`<rect class="st-hl" x=${cxNote - spacing / 2 + 4} y=${20} width=${spacing - 8} height=${80} />`}
      ${pitches.length > 0 &&
        ledgerSteps(pitches).map((s) => {
          const y = BOTTOM - s * 5
          return html`<line key=${s} class="st-ledger" x1=${gx - 4} y1=${y} x2=${gx + HEAD_W * (anyShift ? 2 : 1) + 2} y2=${y} />`
        })}
      ${heads}
      ${ev.sublabel && html`<text class="st-sublabel" x=${cxNote} y=${110}>
        <${MusicText} svg>${ev.sublabel}</${MusicText}>
      </text>`}
      ${ev.label && html`<text class="st-label" x=${cxNote} y=${130}>
        <${MusicText} svg>${ev.label}</${MusicText}>
      </text>`}
    </g>`
  })

  const top = Math.min(5, minY - 30)
  const bottom = hasLabel ? 140 : Math.max(hasSub ? 114 : 100, maxY + 26)
  const box = viewBox ?? `0 ${top} ${W + 4} ${bottom - top}`

  return html`<svg class=${cx('st-svg', fit && 'st-svg--fit', showNames && 'st-svg--names', className)} viewBox=${box} role="img" aria-label=${label}>
    ${[40, 50, 60, 70, 80].map((y) => html`<line key=${y} class="st-line" x1=${0} y1=${y} x2=${W} y2=${y} />`)}
    ${barline === 'single' && html`<line class="st-line" x1=${W} y1=${40} x2=${W} y2=${80} />`}
    ${barline === 'final' && html`
      <line class="st-line" x1=${W - 5} y1=${40} x2=${W - 5} y2=${80} />
      <rect class="st-final" x=${W - 2} y=${40} width=${3.5} height=${40} />
    `}
    <text class="st-glyph" x=${8} y=${70}>
      ${SMUFL.gClef8vb}
    </text>
    ${keySignature.map((p, i) => html`<text key=${i} class="st-glyph" x=${46 + i * 11} y=${staffY(p, BOTTOM)}>
      ${accidentalFor(parsePitch(p).alter ?? 1)}
    </text>`)}
    ${drawn}
    ${children}
  </svg>`
}

/**
 * Caixa com título, opção “Exibir nota” e a pauta (st-box).
 *
 * @param {object} props
 * @param {Node} props.title
 * @param {'h2'|'h3'} [props.titleAs='h3']
 * @param {Node} [props.showNamesLabel] texto da opção (ex.: “Exibir nota”); sem ele não há opção
 * @param {boolean} [props.showNames]
 * @param {(v: boolean) => void} [props.onShowNamesChange]
 * @param {Node} [props.caption] nota embaixo (ex.: “Escrita uma oitava acima…”)
 * @param {Node} props.children  normalmente um <Staff>
 */
export function StaffBox({ title, titleAs: Title = 'h3', showNamesLabel, showNames, onShowNamesChange, caption, className, children }) {
  return html`<div class=${cx('st-box', className)}>
    <div class="st-head">
      <${Title} className="subheading">${title}</${Title}>
      ${showNamesLabel && html`<${Checkbox} className="st-show" checked=${!!showNames} onChange=${(e) => onShowNamesChange?.(e.target.checked)}>
        ${showNamesLabel}
      </${Checkbox}>`}
    </div>
    <div class="st-scroll">${children}</div>
    ${caption && html`<p class="caption muted">${caption}</p>`}
  </div>`
}

