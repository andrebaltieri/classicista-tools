import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Botão só de ícone, sem borda (app-iconbtn): header, “mais opções” de uma linha.
 *
 * @param {object} props
 * @param {string} props.icon
 * @param {string} props.label         texto acessível (obrigatório)
 * @param {'sm'|'md'} [props.size='md'] 36 ou 48 px
 * @param {number} [props.badge]        contador (ex.: notificações novas)
 * @param {boolean} [props.current]     página atual (ex.: engrenagem nas Configurações)
 */
export function IconButton({
  icon,
  label,
  size = 'md',
  badge,
  current,
  href,
  as,
  type = 'button',
  className,
  ...rest
}) {
  const Component = as ?? (href ? 'a' : 'button')
  return html`<${Component}
    className=${cx('app-iconbtn', size === 'sm' && 'app-iconbtn--sm', className)}
    href=${href}
    type=${Component === 'button' ? type : undefined}
    aria-label=${label}
    title=${label}
    aria-current=${current ? 'page' : undefined}
    ...${rest}
  >
    <${Icon} name=${icon} size=${size === 'sm' ? 'sm' : 'md'} />
    ${badge > 0 && html`<span class="app-badge" aria-hidden="true">
      ${badge}
    </span>`}
  </${Component}>`
}
