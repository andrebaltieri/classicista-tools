import { useCallback } from '../view.js'
import { translate } from '../i18n/index.js'
import { useSettings } from './settings.js'

/**
 * Textos da interface no idioma escolhido: `t('tools.title')` ou, com variáveis,
 * `t('tools.ear.round', { n: 1, total: 10 })`.
 */
export function useI18n() {
  const { language } = useSettings()
  const t = useCallback((key, vars) => translate(language, key, vars), [language])
  return { t, language }
}
