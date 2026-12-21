import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Aviso neutro com ícone: dicas, confirmações e observações.
 * Sem cor de status: o sentido vem do ícone e da palavra em negrito.
 *
 * @param {object} props
 * @param {string} [props.icon='info']
 * @param {Node} [props.title] palavra em negrito no início (ex.: “Dica.”)
 * @param {'md'|'sm'} [props.iconSize]
 */
export function Callout({ icon = 'info', iconSize = 'sm', title, className, children, ...rest }) {
  return html`<p class=${cx('cl-callout', 'body-sm', className)} ...${rest}>
    <${Icon} name=${icon} size=${iconSize} />
    <span>
      ${title && html`<strong>${title}</strong>`} ${children}
    </span>
  </p>`
}
