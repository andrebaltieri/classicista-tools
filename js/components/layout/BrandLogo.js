import { html } from '../../view.js'

const LOGOS = 'assets/logos'

/** Logotipo: só a palavra, com as versões preta e branca alternadas pelo CSS conforme o modo. */
export function BrandLogo() {
  return html`<span class="brand-logo">
    <img class="app-logo app-logo--light app-word" src=${`${LOGOS}/wordmark-black.png`} alt="" width="1244" height="217" />
    <img class="app-logo app-logo--dark app-word" src=${`${LOGOS}/wordmark-white.png`} alt="" width="1244" height="217" />
  </span>`
}
