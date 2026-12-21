import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Icon } from '../ui/index.js'

/**
 * Cartão de ferramenta ou treino: ícone em caixa, nome, descrição, rodapé e seta.
 *
 * @param {object} props
 * @param {string} props.icon
 * @param {Node} props.name
 * @param {Node} [props.description]
 * @param {Node} [props.meta]      ex.: “Recorde: 18 acertos seguidos”
 * @param {string} props.href
 */
export function ToolCard({ icon, name, description, meta, href, className }) {
  return html`<a class=${cx('tl-card', className)} href=${href}>
    <span class="tl-card__icon">
      <${Icon} name=${icon} />
    </span>
    <span class="tl-card__body">
      <span class="subheading tl-card__name">${name}</span>
      ${description && html`<span class="body-sm tl-card__desc">${description}</span>`}
    </span>
    ${meta && html`<span class="tl-card__foot">
      <span class="meta cl-num">${meta}</span>
    </span>`}
    <span class="tl-card__go" aria-hidden="true">
      <${Icon} name="arrow-right" size="sm" />
    </span>
  </a>`
}

/** Grade de ToolCard: 1 → 2 colunas; `three` para 3 colunas em ≥ 1280 px. */
export function ToolGrid({ three, className, children }) {
  return html`<div class=${cx('tl-grid', three && 'tl-grid--3', className)}>${children}</div>`
}
