import { html, useId } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Moldura de campo: rótulo em caixa alta, controle e dica/erro.
 * Use os atalhos TextField, SelectField e TextareaField; use Field direto
 * para controles próprios (passe `htmlFor` com o id do controle).
 *
 * @param {object} props
 * @param {Node} props.label
 * @param {Node} [props.labelAction] à direita do rótulo (ex.: “Esqueci minha senha”)
 * @param {Node} [props.hint]
 * @param {boolean} [props.error]  destaca o campo; a dica vira a mensagem de erro
 * @param {string} [props.hintId]
 */
export function Field({ label, labelAction, hint, error, htmlFor, hintId, className, children }) {
  const labelEl = html`<label class="cl-field__label" for=${htmlFor}>
    ${label}
  </label>`
  return html`<div class=${cx('cl-field', error && 'cl-field--error', className)}>
    ${labelAction ? html`<div class="cl-field__label-row">
      ${labelEl}
      ${labelAction}
    </div>` : (
      labelEl
    )}
    ${children}
    ${hint && html`<span class="cl-field__hint" id=${hintId}>
      ${hint}
    </span>`}
  </div>`
}

/**
 * Grupo de controles com legenda (fieldset), ex.: “Notação”, “Subdivisão”, “Cordas”.
 */
export function FieldGroup({ legend, hint, className, children, ...rest }) {
  return html`<fieldset class=${cx('cl-field', className)} ...${rest}>
    <legend class="cl-field__label">${legend}</legend>
    ${children}
    ${hint && html`<span class="cl-field__hint">${hint}</span>`}
  </fieldset>`
}

/** Campo de texto solto (sem rótulo). */
export function Input({ className, ...rest }) {
  return html`<input class=${cx('cl-field__input', className)} ...${rest} />`
}

/**
 * Select nativo com a seta do design system.
 * @param {{ options?: Array<{ value: string, label: Node } | string> }} props
 */
export function Select({ options, className, children, ...rest }) {
  return html`<span class=${cx('cl-select', className)}>
    <select class="cl-field__input" ...${rest}>
      ${options
        ? options.map((option) => {
            const { value, label } = typeof option === 'string' ? { value: option, label: option } : option
            return html`<option key=${value} value=${value}>
              ${label}
            </option>`
          })
        : children}
    </select>
    <${Icon} name="caret-down" size="sm" />
  </span>`
}

function useFieldIds(id) {
  const auto = useId()
  const inputId = id ?? auto
  return { inputId, hintId: `${inputId}-hint` }
}

/** Select com rótulo e dica. */
export function SelectField({ label, hint, error, id, className, ...selectProps }) {
  const { inputId, hintId } = useFieldIds(id)
  return html`<${Field} label=${label} hint=${hint} error=${error} htmlFor=${inputId} hintId=${hintId} className=${className}>
    <${Select} id=${inputId} aria-describedby=${hint ? hintId : undefined} ...${selectProps} />
  </${Field}>`
}
