import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Opções lado a lado; a escolhida fica invertida (cl-seg).
 * Filtros (períodos, status), modos e valores curtos (compasso, rodadas).
 *
 * @param {object} props
 * @param {Array<{ value: string|number, label: Node, icon?: string, ariaLabel?: string, disabled?: boolean }>} props.options
 * @param {string|number} props.value
 * @param {(value: any) => void} props.onChange
 * @param {string} [props.label]   nome acessível do grupo
 * @param {'sm'|'md'} [props.size='md']
 * @param {boolean} [props.fullWidth] as opções dividem a largura do contêiner
 * @param {boolean} [props.scroll]    rola na horizontal quando não couber
 * @param {boolean} [props.stack]     empilha no celular
 */
export function SegmentedControl({
  options,
  value,
  onChange,
  label,
  size = 'md',
  fullWidth,
  scroll,
  stack,
  className,
  ...rest
}) {
  const control = html`<div
    role="group"
    aria-label=${label}
    class=${cx(
      'cl-seg',
      size === 'sm' && 'cl-seg--sm',
      fullWidth && 'cl-seg--full',
      stack && 'cl-seg--stack',
      !scroll && className,
    )}
    ...${rest}
  >
    ${options.map((option) => html`<button
      key=${option.value}
      type="button"
      aria-pressed=${option.value === value}
      aria-label=${option.ariaLabel}
      disabled=${option.disabled}
      onClick=${() => onChange?.(option.value)}
    >
      ${option.icon && html`<${Icon} name=${option.icon} size="sm" />`}
      ${option.label}
    </button>`)}
  </div>`
  return scroll ? html`<div class=${cx('cl-seg-scroll', className)}>${control}</div>` : control
}
