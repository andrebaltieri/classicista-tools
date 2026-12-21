import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'

/**
 * Controle deslizante nativo (input type="range") com o visual do app.
 *
 * @param {object} props
 * @param {number} props.value
 * @param {(value: number) => void} [props.onChange]  recebe o número, não o evento
 * @param {'lg'|'sm'} [props.size='sm']
 * @param {[Node, Node]} [props.ends] rótulos dos extremos (só lg), ex.: ['40', '208']
 * @param {string} [props.label]   aria-label quando não há <label> associado
 * @param {string} [props.valueText] aria-valuetext (ex.: “72 batidas por minuto”)
 */
export function RangeSlider({ value, onChange, min = 0, max = 100, step = 1, size = 'sm', ends, label, valueText, className, ...rest }) {
  const input = html`<input
    type="range"
    class=${cx('cl-range', `cl-range--${size}`, !ends && className)}
    value=${value}
    min=${min}
    max=${max}
    step=${step}
    aria-label=${label}
    aria-valuetext=${valueText}
    onChange=${(e) => onChange?.(Number(e.target.value))}
    ...${rest}
  />`
  if (!ends) return input
  return html`<div class=${cx('mt-slider', className)}>
    ${input}
    <div class="mt-slider__ends meta" aria-hidden="true">
      <span>${ends[0]}</span>
      <span>${ends[1]}</span>
    </div>
  </div>`
}
