/**
 * Preferências deste aparelho (localStorage `classicista-tools:settings`): modo claro/escuro,
 * idioma e menu lateral. O js/boot.js lê a mesma chave antes da primeira pintura da página.
 */
import { useEffect, useState } from '../view.js'

const STORAGE_KEY = 'classicista-tools:settings'

export const MODES = ['auto', 'light', 'dark']
/** Idiomas da interface, cada um com o nome no próprio idioma. */
export const LANGUAGES = [
  { value: 'pt-BR', name: 'Português' },
  { value: 'en', name: 'English' },
  { value: 'es', name: 'Español' },
  { value: 'de', name: 'Deutsch' },
  { value: 'it', name: 'Italiano' },
]

/** Primeiro idioma do navegador que o app tem (`pt-PT` → `pt-BR`, `en-US` → `en`); sem nenhum, pt-BR. */
function browserLanguage() {
  const base = (tag) => tag.split('-')[0].toLowerCase()
  for (const wanted of navigator.languages ?? [navigator.language]) {
    const found = LANGUAGES.find(({ value }) => base(value) === base(wanted))
    if (found) return found.value
  }
  return 'pt-BR'
}

/** Só o que a pessoa escolheu; o que falta segue o padrão (idioma do navegador, tema do sistema). */
function readChosen() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
  } catch {
    // Sem localStorage ou com dado inválido: valem os padrões.
    return {}
  }
}

function withDefaults(saved) {
  return {
    mode: MODES.includes(saved.mode) ? saved.mode : 'auto',
    language: LANGUAGES.some(({ value }) => value === saved.language) ? saved.language : browserLanguage(),
    menuCollapsed: saved.menuCollapsed === true,
  }
}

function apply({ mode, language }) {
  document.documentElement.dataset.theme = mode
  document.documentElement.lang = language
  // Nome, descrição e atalhos do app instalado: um manifest por idioma.
  const manifest = document.querySelector('link[rel="manifest"]')
  const href = `manifests/${language}.json`
  if (manifest && manifest.getAttribute('href') !== href) manifest.setAttribute('href', href)
  // Cor da barra do sistema: no automático segue o aparelho; senão, o modo escolhido.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    const own = meta.dataset.mode
    meta.media = mode === 'auto' ? `(prefers-color-scheme: ${own})` : own === mode ? 'all' : 'not all'
  }
}

let chosen = readChosen()
let settings = withDefaults(chosen)
apply(settings)
const listeners = new Set()

/** Muda uma ou mais preferências; vale na hora e fica salva. */
export function updateSettings(patch) {
  chosen = { ...chosen, ...patch }
  settings = withDefaults(chosen)
  apply(settings)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chosen))
  } catch {
    // Sem localStorage a escolha vale só nesta página.
  }
  listeners.forEach((listener) => listener(settings))
}

/** Preferências atuais; o componente é redesenhado quando elas mudam. */
export function useSettings() {
  const [value, setValue] = useState(settings)
  useEffect(() => {
    listeners.add(setValue)
    return () => listeners.delete(setValue)
  }, [])
  return value
}
