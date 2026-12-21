import { h, html } from '../../view.js'
import { ICONS } from './icons.js'
import { cx } from '../../lib/cx.js'

const SIZE_CLASS = { xs: 'ph--xs', sm: 'ph--sm', md: null, lg: 'ph--lg' }

/**
 * Ícone Phosphor (regular). Decorativo por padrão (aria-hidden);
 * passe `label` quando o ícone sozinho carregar significado.
 *
 * @param {object} props
 * @param {string} props.name    nome do ícone (chave em icons.js)
 * @param {'xs'|'sm'|'md'|'lg'} [props.size='md']  14, 18, 24 ou 32 px
 * @param {string} [props.label] texto acessível
 */
export function Icon({ name, size = 'md', label, className, ...rest }) {
  const elements = ICONS[name]
  if (!elements) {
    console.warn(`Icon: ícone "${name}" não existe.`)
    return null
  }
  return html`<svg
    class=${cx('ph', SIZE_CLASS[size], className)}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 256 256"
    fill="none"
    stroke="currentColor"
    stroke-linecap="square"
    stroke-linejoin="miter"
    stroke-width="16"
    role=${label ? 'img' : undefined}
    aria-label=${label}
    aria-hidden=${label ? undefined : true}
    focusable="false"
    ...${rest}
  >
    ${elements.map(([tag, attrs], i) => h(tag, { key: i, ...attrs }))}
  </svg>`
}
