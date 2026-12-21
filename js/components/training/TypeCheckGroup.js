import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Checkbox, MusicText } from '../ui/index.js'

const LAYOUT_CLASS = { grid: 'rd-meters', meta: 'rd-cats' }

/**
 * Tipos incluídos no treino, em grupos, com “Todos” no topo (marca/desmarca tudo; fica
 * indeterminado quando só parte está marcada). Fórmulas com ♭ ♯ viram glifos.
 *
 * @param {object} props
 * @param {Array<{ label?: Node, layout?: 'grid'|'meta', items: Array<{ value: string, label: Node, meta?: Node }> }>} props.groups
 *        layout grid: 4 colunas (compassos); meta: descrição em linha própria (categorias de sinais)
 * @param {string[]} props.value   valores marcados
 * @param {(value: string[]) => void} props.onChange
 * @param {Node} [props.allLabel]  ex.: “Todos”; sem ele não há a caixa geral
 */
export function TypeCheckGroup({ groups, value, onChange, allLabel, className }) {
  const all = groups.flatMap((g) => g.items.map((i) => i.value))
  const selected = new Set(value)
  const count = all.filter((v) => selected.has(v)).length
  const toggle = (v, on) => {
    const next = new Set(selected)
    if (on) next.add(v)
    else next.delete(v)
    onChange?.(all.filter((x) => next.has(x)))
  }
  return html`<div class=${cx('ea-types', className)}>
    ${allLabel && html`<${Checkbox}
      compact
      className="ea-check--all"
      checked=${count === all.length}
      ref=${(el) => {
        if (el) el.indeterminate = count > 0 && count < all.length
      }}
      onChange=${(e) => onChange?.(e.target.checked ? all : [])}
      meta=${`${count}/${all.length}`}
    >
      ${allLabel}
    </${Checkbox}>`}
    ${groups.map((g, gi) => {
      const items = g.items.map((it) => html`<${Checkbox}
        key=${it.value}
        compact
        checked=${selected.has(it.value)}
        onChange=${(e) => toggle(it.value, e.target.checked)}
        meta=${typeof it.meta === 'string' ? html`<${MusicText}>${it.meta}</${MusicText}>` : it.meta}
      >
        ${it.label}
      </${Checkbox}>`)
      return html`<fieldset key=${gi} class=${cx('ea-group', g.layout === 'meta' && LAYOUT_CLASS.meta)}>
        ${g.label && html`<legend class="label">${g.label}</legend>`}
        ${g.layout === 'grid' ? html`<div class=${LAYOUT_CLASS.grid}>${items}</div>` : items}
      </fieldset>`
    })}
  </div>`
}
