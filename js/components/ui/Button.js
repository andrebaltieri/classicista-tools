import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Botão do design system (cl-btn). Vira <a> quando recebe `href`,
 * ou qualquer componente via `as` (ex.: o Link do roteador).
 *
 * @param {object} props
 * @param {'default'|'primary'|'ghost'} [props.variant='default']
 * @param {'sm'|'md'|'lg'} [props.size='md']  36, 48 ou 56 px de altura
 * @param {boolean} [props.block]     ocupa a largura toda
 * @param {boolean} [props.flush]     ghost alinhado à esquerda, sem recuo
 * @param {string}  [props.icon]      ícone antes do texto
 * @param {string}  [props.iconEnd]   ícone depois do texto
 * @param {'sm'|'md'} [props.iconSize='sm']
 * @param {string}  [props.label]     só ícone: texto acessível (também vira title)
 * @param {boolean} [props.pressed]   botão de alternância (aria-pressed)
 */
export function Button({
  variant = 'default',
  size = 'md',
  block = false,
  flush = false,
  icon,
  iconEnd,
  iconSize = 'sm',
  label,
  pressed,
  href,
  as,
  type = 'button',
  className,
  children,
  ...rest
}) {
  const Component = as ?? (href ? 'a' : 'button')
  const iconOnly = !children && Boolean(icon) && !iconEnd
  const isButton = Component === 'button'

  return html`<${Component}
    className=${cx(
      'cl-btn',
      variant !== 'default' && `cl-btn--${variant}`,
      size !== 'md' && `cl-btn--${size}`,
      block && 'cl-btn--block',
      flush && 'cl-btn--flush',
      iconOnly && 'cl-btn--icon',
      className,
    )}
    href=${href}
    type=${isButton ? type : undefined}
    aria-pressed=${pressed === undefined ? undefined : pressed}
    aria-label=${iconOnly ? label : undefined}
    title=${iconOnly ? label : undefined}
    ...${rest}
  >
    ${icon && html`<${Icon} name=${icon} size=${iconSize} />`}
    ${children}
    ${iconEnd && html`<${Icon} name=${iconEnd} size=${iconSize} />`}
  </${Component}>`
}
