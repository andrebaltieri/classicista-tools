import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { SMUFL } from '../../lib/smufl.js'
import { Icon, MusicText, SegmentedControl } from '../ui/index.js'

const GRID_CLASS = { note: 'ea-answers--note', wide: 'ea-answers--wide', 7: 'rd-answers--7', 4: 'rd-answers--4', 2: 'rd-answers--2' }

/**
 * Grade de botões de resposta.
 *
 * @param {object} props
 * @param {'note'|'wide'|7|4|2} [props.columns='note']  note: 6 colunas (4 no celular); wide: cartões de 180 px; 7/4/2: leitura
 * @param {string} [props.label]  aria-label do grupo
 */
export function AnswerGrid({ columns = 'note', label, className, children }) {
  return html`<div class=${cx('ea-answers', GRID_CLASS[columns], className)} role="group" aria-label=${label}>
    ${children}
  </div>`
}

function Mark({ state }) {
  if (state === 'right') return html`<${Icon} name="check" size="sm" className="ea-ans__mark" />`
  if (state === 'wrong') return html`<${Icon} name="x" size="sm" className="ea-ans__mark" />`
  return null
}

/**
 * Botão de resposta. Textos com ♯ ♭ ♮ viram glifos Bravura.
 *
 * @param {object} props
 * @param {Node} props.name   ex.: “Dó♯”, “Sétima maior”
 * @param {Node} [props.alt]  enarmonia ou fórmula (ex.: “Ré♭”, “1 3 5 ♭7”)
 * @param {boolean} [props.wide]         cartão largo, texto à esquerda
 * @param {boolean} [props.accidental]   nota alterada: fundo rebaixado (teclas pretas)
 * @param {'right'|'wrong'} [props.state] depois da resposta: certa (invertida) ou marcada errada (riscada)
 * @param {boolean} [props.pressed]      resposta escolhida (aria-pressed)
 */
export function AnswerButton({ name, alt, wide, accidental, state, pressed, className, children, ...rest }) {
  return html`<button
    type="button"
    class=${cx('ea-ans', wide ? 'ea-ans--wide' : 'ea-ans--note', accidental && 'is-acc', state && `is-${state}`, className)}
    aria-pressed=${pressed}
    ...${rest}
  >
    ${children ?? html`
      <span class="ea-ans__name">
        <${MusicText}>${name}</${MusicText}>
      </span>
      ${alt != null && html`<span class="ea-ans__alt">
        <${MusicText}>${alt}</${MusicText}>
      </span>`}
    `}
    <${Mark} state=${state} />
  </button>`
}

/**
 * Resposta com glifo SMuFL: dinâmica (só o glifo, nome no aria-label) ou figura rítmica (glifo + nome + duração).
 *
 * @param {object} props
 * @param {'dynamic'|'figure'} props.kind
 * @param {string} props.glyph   caracteres SMuFL (ex.: SMUFL.dynamicMezzo + SMUFL.dynamicForte)
 * @param {Node} props.name  dinâmica: texto acessível (“mf”); figura: nome visível (“Mínima”)
 * @param {Node} [props.alt] figura: duração (“2 tempos”)
 */
export function GlyphAnswer({ kind, glyph, name, alt, state, pressed, className, ...rest }) {
  if (kind === 'dynamic') {
    return html`<${AnswerButton} state=${state} pressed=${pressed} className=${cx('rd-ans-dyn', className)} aria-label=${typeof name === 'string' ? name : undefined} ...${rest}>
      <span class="rd-dyn-glyph" aria-hidden="true">
        ${glyph}
      </span>
    </${AnswerButton}>`
  }
  return html`<${AnswerButton} wide state=${state} pressed=${pressed} className=${cx('rd-ans-fig', className)} ...${rest}>
    <span class="rd-fig" aria-hidden="true">
      ${glyph}
    </span>
    <span class="rd-fig__text">
      <span class="ea-ans__name">${name}</span>
      ${alt != null && html`<span class="ea-ans__alt">${alt}</span>`}
    </span>
  </${AnswerButton}>`
}

/**
 * Uma parte da resposta, com rótulo (ex.: “1 · Nota”, “2 · E a dinâmica embaixo da nota?”).
 * Envolva várias em <AnswerParts>.
 */
export function AnswerPart({ label, className, children }) {
  return html`<div class=${cx('rd-part', className)}>
    <div class="rd-part__head label">${label}</div>
    ${children}
  </div>`
}

export function AnswerParts({ className, children }) {
  return html`<div class=${cx('rd-parts', className)}>${children}</div>`
}

const ACC_GLYPH = { flat: SMUFL.flat, natural: SMUFL.natural, sharp: SMUFL.sharp }

/**
 * Seletor de acidente (♭ ♮ ♯) com glifos Bravura. Clicar no escolhido desmarca.
 *
 * @param {object} props
 * @param {'flat'|'natural'|'sharp'|null} props.value
 * @param {(value: 'flat'|'natural'|'sharp'|null) => void} props.onChange
 * @param {Node} props.label  texto visível à esquerda (ex.: “Acidente”)
 * @param {{ flat: string, natural: string, sharp: string }} props.names  nomes acessíveis (“Bemol”, “Bequadro”, “Sustenido”)
 */
export function AccidentalPicker({ value, onChange, label, names, disabled, className }) {
  const options = ['flat', 'natural', 'sharp'].map((v) => ({
    value: v,
    ariaLabel: names[v],
    disabled,
    label: html`<span class="rd-acc" aria-hidden="true">
      ${ACC_GLYPH[v]}
    </span>`,
  }))
  return html`<div class=${cx('rd-acc-row', className)}>
    <span class="caption">${label}</span>
    <${SegmentedControl} className="rd-acc-seg" options=${options} value=${value} label=${typeof label === 'string' ? label : undefined} onChange=${(v) => onChange?.(v === value ? null : v)} />
  </div>`
}

/**
 * Pergunta do treino de leitura: figura com a pauta (passe o SVG como children) e a pergunta (h2).
 *
 * @param {object} props
 * @param {Node} props.children  a pauta (ex.: <Staff …/> de components/music)
 * @param {Node} [props.caption] legenda (ex.: “Clave de sol com 8, como se escreve para violão.”)
 * @param {Node} props.question
 * @param {string} [props.questionId]
 */
export function ReadingQuestion({ children, caption, question, questionId, className }) {
  return html`
    <figure class=${cx('rd-staff', className)}>
      ${children}
      ${caption && html`<figcaption class="caption">${caption}</figcaption>`}
    </figure>
    <h2 class="heading rd-q" id=${questionId}>
      ${question}
    </h2>
  `
}
