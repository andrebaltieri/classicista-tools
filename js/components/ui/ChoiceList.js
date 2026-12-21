import { html, useId } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { LevelDots } from './Tag.js'

/**
 * Lista de opções exclusivas (radio) empilhada; a selecionada fica invertida.
 *
 * @param {object} props
 * @param {Array<{ value: string, label: Node, caption?: Node, level?: number, aside?: Node, disabled?: boolean }>} props.options
 *        `level` desenha LevelDots (de `levelMax`) ao lado do nome; `aside` substitui os pontos por outro conteúdo
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {string} props.label   legenda (visualmente oculta) do grupo
 * @param {number} [props.levelMax=4]
 */
export function ChoiceList({ options, value, onChange, label, levelMax = 4, name, className }) {
  const autoName = useId()
  const groupName = name ?? autoName
  return html`<fieldset class=${cx('ea-levels', className)}>
    <legend class="visually-hidden">${label}</legend>
    ${options.map((o) => html`<label key=${o.value} class="ea-level">
      <input type="radio" name=${groupName} value=${o.value} checked=${value === o.value} disabled=${o.disabled} onChange=${() => onChange?.(o.value)} />
      <span class="ea-level__box">
        <span class="ea-level__name">
          <span>${o.label}</span>
          ${o.aside ?? (o.level != null && html`<${LevelDots} value=${o.level} max=${levelMax} />`)}
        </span>
        ${o.caption && html`<span class="ea-level__caption meta">${o.caption}</span>`}
      </span>
    </label>`)}
  </fieldset>`
}
