import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Breadcrumbs } from '../ui/Breadcrumbs.js'
import { HeaderStaff } from './HeaderStaff.js'

/**
 * Cabeçalho de uma tela do app: trilha de navegação, título (h1), descrição e ações.
 *
 * @param {object} props
 * @param {Node} props.title
 * @param {Node} [props.lead]   parágrafo de apresentação
 * @param {Node} [props.meta]   linha pequena sob o título
 * @param {Node} [props.actions] botões à direita do título (ex.: “Nova obra”)
 * @param {Array<{label: Node, href?: string}>} [props.crumbs]
 * @param {string} [props.crumbsLabel] aria-label da trilha (ex.: “Trilha de navegação”)
 */
export function PageHeader({ title, lead, meta, actions, crumbs, crumbsLabel, className, children }) {
  const text = html`
    <h1 class="title">${title}</h1>
    ${meta && html`<p class="meta">${meta}</p>`}
    ${lead && html`<p class="body app-main__lead">${lead}</p>`}
  `
  return html`<header class=${cx('app-main__head', !actions && 'app-main__head--staff', className)}>
    ${crumbs && html`<${Breadcrumbs} items=${crumbs} label=${crumbsLabel} />`}
    ${actions ? html`<div class="app-main__row">
      <div>${text}</div>
      <div class="app-main__actions">${actions}</div>
    </div>` : (
      text
    )}
    ${!actions && html`<${HeaderStaff} />`}
    ${children}
  </header>`
}

/**
 * Corpo da tela: seções empilhadas com 48 px entre elas.
 *
 * @param {object} props
 * @param {boolean} [props.narrow] formulários (880 px, alinhado à esquerda)
 * @param {boolean} [props.plain]  sem o espaçamento de seções (layout próprio dentro)
 */
export function PageBody({ narrow, plain, as: Component = 'div', className, children, ...rest }) {
  return html`<${Component} className=${cx('app-main__body', !plain && 'rt', narrow && 'app-main__body--narrow', className)} ...${rest}>
    ${children}
  </${Component}>`
}

/**
 * Seção com cabeçalho (h2.heading), descrição e ação opcional.
 *
 * @param {object} props
 * @param {Node} [props.title]
 * @param {string} [props.titleId]   liga aria-labelledby da seção
 * @param {Node} [props.eyebrow]  rótulo acima do título (ex.: “Bloco 1”)
 * @param {Node} [props.description]
 * @param {Node} [props.action]  ex.: <Button variant="ghost" iconEnd="arrow-right">Ver tudo</Button>
 * @param {string} [props.label]  aria-label quando não há título visível
 */
export function Section({ title, titleId, titleAs: Title = 'h2', eyebrow, description, action, label, as: Component = 'section', className, children, ...rest }) {
  const hasHead = title || eyebrow || description || action
  return html`<${Component} className=${cx('rt-section', className)} aria-labelledby=${title && titleId ? titleId : undefined} aria-label=${!titleId ? label : undefined} ...${rest}>
    ${hasHead && html`<div class="rt-section__head">
      <div>
        ${eyebrow && html`<span class="rt-section__eyebrow label">${eyebrow}</span>`}
        ${title && html`<${Title} className="heading" id=${titleId}>
          ${title}
        </${Title}>`}
        ${description && html`<p class="body-sm rt-section__desc">${description}</p>`}
      </div>
      ${action}
    </div>`}
    ${children}
  </${Component}>`
}

/**
 * Duas colunas: conteúdo principal + coluna lateral. Uma coluna só abaixo do ponto de quebra.
 *
 * @param {object} props
 * @param {Node} props.aside
 * @param {320|340} [props.asideWidth=320]
 * @param {1024|1100} [props.breakpoint=1100]
 * @param {boolean} [props.sticky]  coluna lateral gruda abaixo do header (≥ 1100 px)
 * @param {boolean} [props.wideGap] 48 px entre colunas (Início)
 * @param {string} [props.asideLabel] aria-label do <aside>
 */
export function SplitLayout({ aside, asideWidth = 320, breakpoint = 1100, sticky, wideGap, asideLabel, className, children, style }) {
  return html`<div
    class=${cx('split', `split--at-${breakpoint}`, sticky && 'split--sticky', wideGap && 'split--wide-gap', className)}
    style=${asideWidth !== 320 ? { '--split-aside': `${asideWidth}px`, ...style } : style}
  >
    <div class="split__main">${children}</div>
    <aside class="split__aside" aria-label=${asideLabel}>
      ${aside}
    </aside>
  </div>`
}
