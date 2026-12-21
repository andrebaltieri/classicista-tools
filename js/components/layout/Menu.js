import { html, useEffect, useRef, useState } from '../../view.js'
import { Icon } from '../ui/Icon.js'

/**
 * Botão do header que abre uma lista de escolha única (idioma, modo claro/escuro).
 * Fecha ao escolher, com Esc e com um clique fora.
 *
 * @param {object} props
 * @param {string} props.icon
 * @param {string} props.label  nome acessível do botão e da lista
 * @param {Array<{ value: string, label: string, lang?: string }>} props.options
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 */
export function Menu({ icon, label, options, value, onChange }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (!ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      ref.current.querySelector('summary').focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const choose = (next) => {
    onChange(next)
    setOpen(false)
    ref.current.querySelector('summary').focus()
  }

  return html`<details ref=${ref} class="app-menu" open=${open} onToggle=${(e) => setOpen(e.currentTarget.open)}>
    <summary class="app-iconbtn" aria-label=${label} title=${label}>
      <${Icon} name=${icon} />
    </summary>
    <ul class="app-menu__list" aria-label=${label}>
      ${options.map(
        (option) => html`<li key=${option.value}>
          <button type="button" class="app-menu__item" lang=${option.lang} aria-current=${option.value === value ? 'true' : undefined} onClick=${() => choose(option.value)}>
            <span>${option.label}</span>
            ${option.value === value && html`<${Icon} name="check" size="sm" />`}
          </button>
        </li>`,
      )}
    </ul>
  </details>`
}
