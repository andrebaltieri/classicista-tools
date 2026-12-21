import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'

/**
 * Caixa de seleção quadrada (cl-check). Aceita todos os atributos de <input>.
 *
 * @param {object} props
 * @param {Node} props.children  texto
 * @param {Node} [props.meta]    à direita (ex.: “5 min”, “1 3 5”)
 * @param {boolean} [props.strike]  risca o texto quando marcada (etapas da rotina)
 * @param {boolean} [props.compact] espaçamento menor, para listas de opções
 * @param {boolean} [props.alignTop] caixa alinhada à primeira linha (texto longo)
 */
export function Checkbox({ children, meta, strike, compact, alignTop, className, textClassName, ...inputProps }) {
  return html`<label
    class=${cx(
      'cl-check',
      strike && 'cl-check--strike',
      compact && 'cl-check--compact',
      alignTop && 'cl-check--top',
      className,
    )}
  >
    <input type="checkbox" ...${inputProps} />
    <span class=${cx('cl-check__text', textClassName)}>${children}</span>
    ${meta != null && html`<span class="cl-check__meta">${meta}</span>`}
  </label>`
}
