import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Trilha de navegação. O último item é a página atual.
 *
 * @param {object} props
 * @param {Array<{ label: Node, href?: string }>} props.items
 * @param {string} props.label   nome acessível (ex.: “Trilha de navegação”)
 */
export function Breadcrumbs({ items, label, className }) {
  return html`<nav class=${cx('app-crumbs', className)} aria-label=${label}>
    <ol>
      ${items.map((item, i) => {
        const last = i === items.length - 1
        return html`<li key=${i}>
          ${last ? html`<span aria-current="page">${item.label}</span>` : html`
            <a href=${item.href}>
              ${item.label}
            </a>
            <${Icon} name="caret-right" size="sm" className="app-crumbs__sep" />
          `}
        </li>`
      })}
    </ol>
  </nav>`
}
