import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Button } from './Button.js'

/**
 * Valor numérico com botões − e + (role="spinbutton" no valor; setas do teclado também mudam).
 *
 * @param {object} props
 * @param {number} props.value
 * @param {(value: number) => void} props.onChange
 * @param {number} [props.min]
 * @param {number} [props.max]
 * @param {number} [props.step=1]
 * @param {string} [props.unit]           ex.: “Hz”, “bpm”
 * @param {string} props.label            nome acessível do valor (ex.: “Lá de referência”)
 * @param {string} props.decrementLabel   ex.: “Diminuir”
 * @param {string} props.incrementLabel   ex.: “Aumentar”
 * @param {(value: number) => string} [props.format]
 */
export function Stepper({ value, onChange, min = -Infinity, max = Infinity, step = 1, unit, label, decrementLabel, incrementLabel, format = String, className, id }) {
  const clamp = (v) => Math.min(max, Math.max(min, v))
  const set = (v) => {
    const next = clamp(Math.round(v / step) * step)
    if (next !== value) onChange?.(next)
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(value + step)
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(value - step)
    else if (e.key === 'Home' && Number.isFinite(min)) set(min)
    else if (e.key === 'End' && Number.isFinite(max)) set(max)
    else return
    e.preventDefault()
  }
  return html`<div class=${cx('tn-stepper', className)}>
    <${Button} icon="minus" label=${decrementLabel} onClick=${() => set(value - step)} disabled=${value <= min} />
    <output
      id=${id}
      class="tn-stepper__value"
      role="spinbutton"
      tabindex=${0}
      aria-label=${label}
      aria-valuenow=${value}
      aria-valuemin=${Number.isFinite(min) ? min : undefined}
      aria-valuemax=${Number.isFinite(max) ? max : undefined}
      aria-valuetext=${unit ? `${format(value)} ${unit}` : format(value)}
      onKeyDown=${onKeyDown}
    >
      ${format(value)}
      ${unit && html`<span class="tn-stepper__unit">${unit}</span>`}
    </output>
    <${Button} icon="plus" label=${incrementLabel} onClick=${() => set(value + step)} disabled=${value >= max} />
  </div>`
}
