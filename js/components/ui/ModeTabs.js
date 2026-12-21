import { html, useId } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from './Icon.js'

/**
 * Abas de modo com ícone (ea-tabs): Nota/Acorde/Escala nos treinos,
 * Partitura/Tablatura/Ambos na obra. Grupo de rádio acessível pelo teclado.
 *
 * @param {object} props
 * @param {Array<{ value: string, label: Node, icon?: string }>} props.options
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {string} props.label    nome acessível do grupo
 * @param {boolean} [props.scroll] rola na horizontal no celular em vez de esticar
 */
export function ModeTabs({ options, value, onChange, label, scroll, name, className }) {
  const autoName = useId()
  const groupName = name ?? autoName
  const tabs = html`<div role="radiogroup" aria-label=${label} class=${cx('ea-tabs', scroll && 'ea-tabs--scroll', !scroll && className)}>
    ${options.map((option) => html`<label key=${option.value} class="ea-tab">
      <input
        type="radio"
        name=${groupName}
        value=${option.value}
        checked=${option.value === value}
        onChange=${() => onChange?.(option.value)}
      />
      <span>
        ${option.icon && html`<${Icon} name=${option.icon} size="sm" />`}
        ${option.label}
      </span>
    </label>`)}
  </div>`
  return scroll ? html`<div class=${cx('ea-tabs-scroll', className)}>${tabs}</div>` : tabs
}
