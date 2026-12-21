import { Fragment, html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Button, MusicText, Tag } from '../ui/index.js'
import { ChordDiagram } from './ChordDiagram.js'

/**
 * Sequência de notas da escala com os passos entre elas (T, St, T+St…).
 *
 * @param {object} props
 * @param {Array<{ name: string, degree?: string|number, tonic?: boolean }>} props.notes
 * @param {string[]} [props.steps]  passo entre cada par de notas (tamanho notes.length − 1); decorativo
 * @param {string} [props.label]    aria-label da lista
 * @param {number} [props.active]   índice da nota que está soando (fica destacada)
 */
export function NoteSequence({ notes, steps = [], label, active, className }) {
  return html`<ol class=${cx('sc-seq', className)} aria-label=${label}>
    ${notes.map((n, i) => html`<${Fragment} key=${i}>
      ${i > 0 && steps[i - 1] && html`<li class="sc-seq__step meta" aria-hidden="true">
        ${steps[i - 1]}
      </li>`}
      <li class=${cx('sc-seq__note', n.tonic && 'is-tonic', i === active && 'is-active')}>
        <span class="sc-seq__name">
          <${MusicText}>${n.name}</${MusicText}>
        </span>
        ${n.degree != null && html`<span class="meta cl-num">
          <${MusicText}>${String(n.degree)}</${MusicText}>
        </span>`}
      </li>
    </${Fragment}>`)}
  </ol>`
}

/**
 * Graus do campo harmônico (I Sol Tônica, ii Lá m Supertônica…).
 * @param {{ degrees: Array<{ roman: string, chord: string, name?: Node, tonic?: boolean }>, label?: string }} props
 */
export function DegreeList({ degrees, label, className }) {
  return html`<ol class=${cx('cf-degs', className)} aria-label=${label}>
    ${degrees.map((d, i) => html`<li key=${i} class=${cx('cf-deg', d.tonic && 'is-tonic')}>
      <span class="cf-deg__roman">${d.roman}</span>
      <span class="cf-deg__chord">
        <${MusicText}>${d.chord}</${MusicText}>
      </span>
      ${d.name && html`<span class="cf-deg__fn meta">${d.name}</span>`}
    </li>`)}
  </ol>`
}

/**
 * Notas de uma escala em linha, com título pequeno (ciclo de quintas).
 * @param {{ title: Node, notes: string[], active?: number }} props
 *        `active`: índice da nota que está soando (fica destacada)
 */
export function ScaleNotes({ title, notes, active, className }) {
  return html`<div class=${cx('cf-scale', className)}>
    <span class="label muted">${title}</span>
    <p class="cf-scale__notes">
      ${notes.map((n, i) => html`<${Fragment} key=${i}>
        ${i > 0 && ' '}
        <span class=${cx('cf-scale__note', i === active && 'is-active')}>
          <${MusicText}>${n}</${MusicText}>
        </span>
      </${Fragment}>`)}
    </p>
  </div>`
}

/**
 * Resumo do acorde: símbolo grande, nome por extenso, fatos (notas, fórmula) e descrição.
 *
 * @param {object} props
 * @param {string} props.symbol    ex.: “Am”, “F♯m7”
 * @param {Node} props.name  ex.: “Lá menor” (h2)
 * @param {string} [props.nameId]
 * @param {Array<{ term: Node, value: string }>} [props.facts]
 * @param {Node} [props.description]
 */
export function ChordSummary({ symbol, name, nameId, facts = [], description, className }) {
  return html`<div class=${cx('cd-summary', className)}>
    <div class="cd-summary__name">
      <span class="cd-symbol cl-num">
        <${MusicText}>${symbol}</${MusicText}>
      </span>
      <h2 class="heading" id=${nameId}>
        ${name}
      </h2>
    </div>
    ${facts.length > 0 && html`<dl class="cd-facts">
      ${facts.map((f, i) => html`<div key=${i}>
        <dt class="cl-field__label">${f.term}</dt>
        <dd class="cl-num">
          <${MusicText}>${f.value}</${MusicText}>
        </dd>
      </div>`)}
    </dl>`}
    ${description && html`<p class="body-sm cd-intervals">${description}</p>`}
  </div>`
}

/**
 * Cartão de uma digitação: título, dificuldade, diagrama, cifra de casas e botão “Ouvir”.
 *
 * @param {object} props
 * @param {Node} props.title     ex.: “Posição aberta”
 * @param {Node} [props.level]   ex.: “Fácil” (etiqueta)
 * @param {object} props.diagram            props do ChordDiagram (frets, fingers, barre, position, notes, intervals, label)
 * @param {Node} [props.shape]   ex.: “×–0–2–2–1–0”
 * @param {Node} [props.listenLabel]  ex.: “Ouvir” (ou “Parar” enquanto toca)
 * @param {() => void} [props.onListen]
 * @param {boolean} [props.listening]  tocando agora: ícone de parar e cartão destacado
 * @param {boolean} [props.listenDisabled]
 * @param {string} [props.listenTitle]  dica do botão (ex.: por que está desativado)
 */
export function ChordCard({ title, level, diagram, shape, listenLabel, onListen, listening, listenDisabled, listenTitle, className }) {
  return html`<article class=${cx('cd-card', listening && 'is-playing', className)}>
    <div class="cd-card__head">
      <h3 class="subheading">${title}</h3>
      ${level && html`<${Tag} variant="muted">${level}</${Tag}>`}
    </div>
    <${ChordDiagram} ...${diagram} />
    ${(shape || listenLabel) && html`<div class="cd-card__foot">
      ${shape && html`<span class="meta cl-num">${shape}</span>`}
      ${listenLabel && html`<${Button} size="sm" icon=${listening ? 'stop' : 'speaker-high'} onClick=${onListen} disabled=${listenDisabled} title=${listenTitle}>
        ${listenLabel}
      </${Button}>`}
    </div>`}
  </article>`
}

/** Grade de cartões de digitação (1 coluna; 3 a partir de 768 px). */
export function ChordCardGrid({ className, children }) {
  return html`<div class=${cx('cd-cards', className)}>${children}</div>`
}
