import ptBR from './pt-BR.js'
import en from './en.js'
import es from './es.js'
import de from './de.js'
import it from './it.js'

/** Mensagens por idioma. pt-BR é a referência: chave ausente em outro idioma cai nele. */
const MESSAGES = { 'pt-BR': ptBR, en, es, de, it }
const FALLBACK_LANGUAGE = 'pt-BR'

function lookup(messages, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), messages)
}

/**
 * Traduz uma chave com pontos (ex.: 'tools.tuner.title'), trocando `{nome}` pelos valores de `vars`.
 * Sem tradução no idioma pedido, usa pt-BR; sem nenhuma, devolve a própria chave (fácil de notar na tela).
 */
export function translate(language, key, vars) {
  let text = lookup(MESSAGES[language], key)
  if (typeof text !== 'string') text = lookup(MESSAGES[FALLBACK_LANGUAGE], key)
  if (typeof text !== 'string') {
    console.warn(`[i18n] chave sem tradução: ${key}`)
    return key
  }
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match))
}
