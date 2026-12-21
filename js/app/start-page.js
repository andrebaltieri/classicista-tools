import { html, render, useEffect } from '../view.js'
import { BrandLogo } from '../components/layout/BrandLogo.js'
import { Menu } from '../components/layout/Menu.js'
import { Icon } from '../components/ui/Icon.js'
import { IconButton } from '../components/ui/IconButton.js'
import { paths } from './paths.js'
import { LANGUAGES, MODES, updateSettings, useSettings } from './settings.js'
import { TOOL_GROUPS } from './tool-list.js'
import { useI18n } from './use-i18n.js'

const MODE_ICONS = { auto: 'circle-half', light: 'sun', dark: 'moon' }

function NavLink({ href, icon, current, collapsed, children }) {
  return html`<li>
    <a class="app-nav__link" href=${href} aria-current=${current ? 'page' : undefined} title=${collapsed ? children : undefined}>
      <${Icon} name=${icon} />
      <span>${children}</span>
    </a>
  </li>`
}

/** Estrutura comum das telas: header, menu lateral (tablet em diante) e o miolo da tela. */
function App({ current, Page }) {
  const { t, language } = useI18n()
  const { mode, menuCollapsed: collapsed } = useSettings()
  const pageName = current === 'tools' ? t('tools.title') : t(`tools.items.${current}.name`)

  useEffect(() => {
    document.title = current === 'tools' ? 'Classicista' : `${pageName} · Classicista`
  }, [current, pageName])

  return html`<div class=${collapsed ? 'app app--nav-collapsed' : 'app'}>
    <a class="app-skip" href="#content">${t('shell.skip')}</a>
    <header class="app-header">
      <div class="app-header__start">
        <${IconButton}
          icon="sidebar"
          className="app-header__toggle"
          label=${t(collapsed ? 'shell.nav.expand' : 'shell.nav.collapse')}
          aria-expanded=${!collapsed}
          aria-controls="app-sidebar"
          onClick=${() => updateSettings({ menuCollapsed: !collapsed })}
        />
        <a class="app-brand" href=${paths.tools} aria-label=${`Classicista · ${t('tools.title')}`}>
          <${BrandLogo} />
        </a>
      </div>
      <div class="app-header__actions">
        <${Menu}
          icon="globe"
          label=${t('shell.language')}
          options=${LANGUAGES.map(({ value, name }) => ({ value, label: name, lang: value }))}
          value=${language}
          onChange=${(value) => updateSettings({ language: value })}
        />
        <${Menu}
          icon=${MODE_ICONS[mode]}
          label=${t('shell.mode')}
          options=${MODES.map((value) => ({ value, label: t(`shell.modes.${value}`) }))}
          value=${mode}
          onChange=${(value) => updateSettings({ mode: value })}
        />
      </div>
    </header>
    <nav id="app-sidebar" class=${collapsed ? 'app-sidebar app-sidebar--collapsed' : 'app-sidebar'} aria-label=${t('shell.nav.label')}>
      <ul class="app-nav">
        <${NavLink} href=${paths.tools} icon="wrench" current=${current === 'tools'} collapsed=${collapsed}>${t('tools.title')}</${NavLink}>
      </ul>
      ${TOOL_GROUPS.map(
        (group) => html`<ul key=${group.key} class="app-nav" aria-label=${t(`tools.groups.${group.key}.title`)}>
          ${group.tools.map(
            ({ key, href, icon }) =>
              html`<${NavLink} key=${key} href=${href} icon=${icon} current=${current === key} collapsed=${collapsed}>${t(`tools.items.${key}.name`)}</${NavLink}>`,
          )}
        </ul>`,
      )}
    </nav>
    <main class="app-main" id="content" tabindex="-1">
      <${Page} />
    </main>
  </div>`
}

/**
 * Monta a página: chamado no fim de cada arquivo de js/pages.
 *
 * @param {string} current  ferramenta aberta (chave em tool-list.js) ou 'tools' na página inicial
 * @param {Function} Page   componente com o conteúdo da tela
 */
export function startPage(current, Page) {
  render(html`<${App} current=${current} Page=${Page} />`, document.getElementById('app'))
}
