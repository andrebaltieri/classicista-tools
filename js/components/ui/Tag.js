import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'

/**
 * Etiqueta em caixa alta (cl-tag): status, dificuldade, origem da obra.
 * Com `href` ou `onClick` vira um chip clicável em caixa normal.
 *
 * @param {object} props
 * @param {'default'|'solid'|'muted'} [props.variant='default']
 */
export function Tag({ variant = 'default', href, onClick, as, className, children, ...rest }) {
  const interactive = Boolean(href || onClick || as)
  const Component = as ?? (href ? 'a' : onClick ? 'button' : 'span')
  return html`<${Component}
    className=${cx('cl-tag', variant !== 'default' && `cl-tag--${variant}`, interactive && 'cl-tag--chip', className)}
    href=${href}
    onClick=${onClick}
    type=${Component === 'button' ? 'button' : undefined}
    ...${rest}
  >
    ${children}
  </${Component}>`
}

/** Lista de chips (ex.: acordes relacionados). `items`: [{ label, href, onClick? }] */
export function TagList({ items, className, ...rest }) {
  return html`<ul class=${cx('cl-tags', className)} ...${rest}>
    ${items.map((item) => html`<li key=${item.key ?? item.label}>
      <${Tag} href=${item.href} onClick=${item.onClick} as=${item.as}>
        ${item.label}
      </${Tag}>
    </li>`)}
  </ul>`
}

/**
 * Nível de dificuldade em quadrados (cl-level). Decorativo: o texto do nível
 * vai em `children` (ex.: “Intermediário”) ou fica a cargo de quem usa.
 *
 * @param {{ value: number, max?: number, children?: Node }} props
 */
export function LevelDots({ value, max = 3, className, children }) {
  const dots = html`<span class=${cx('cl-level', !children && className)} aria-hidden="true">
    ${Array.from({ length: max }, (_, i) => html`<i key=${i} class=${i < value ? 'is-on' : undefined} />`)}
  </span>`
  if (!children) return dots
  return html`<span class=${cx('cl-level-label', className)}>
    ${dots}
    ${children}
  </span>`
}
