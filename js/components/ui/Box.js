import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'

/**
 * Caixa com borda e título (hm-box): “Você segue”, “Ajustes”, “Nível”, “Linha do tempo”.
 *
 * @param {object} props
 * @param {Node} [props.title]
 * @param {'h2'|'h3'} [props.titleAs='h2']
 * @param {string} [props.titleClassName='subheading']
 * @param {Node} [props.aside] à direita do título (contagem, link)
 * @param {boolean} [props.roomy]  mais espaço entre os blocos (painéis de ajustes)
 */
export function Box({ title, titleAs: Title = 'h2', titleClassName = 'subheading', titleId, aside, roomy, as: Component = 'section', className, children, ...rest }) {
  return html`<${Component} className=${cx('hm-box', roomy && 'hm-box--roomy', className)} aria-labelledby=${title && titleId ? titleId : undefined} ...${rest}>
    ${(title || aside) && html`<div class="hm-box__head">
      ${title && html`<${Title} className=${titleClassName} id=${titleId}>
        ${title}
      </${Title}>`}
      ${aside}
    </div>`}
    ${children}
  </${Component}>`
}

/**
 * Painel principal de uma ferramenta ou treino (tn-panel).
 *
 * @param {object} props
 * @param {Node} [props.top]  linha de cima: status à esquerda, ação ou etiqueta à direita
 * @param {boolean} [props.tight]  blocos mais próximos (24 px em vez de 32 px)
 */
export function Panel({ top, tight, as: Component = 'section', className, children, ...rest }) {
  return html`<${Component} className=${cx('tn-panel', tight && 'tn-panel--tight', className)} ...${rest}>
    ${top && html`<div class="tn-panel__top">${top}</div>`}
    ${children}
  </${Component}>`
}
