import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { SMUFL } from '../../lib/smufl.js'
import { Icon, MusicText } from '../ui/index.js'

/**
 * Leitura do afinador: corda, nota grande com oitava e frequência. Anuncia mudanças (aria-live).
 *
 * @param {object} props
 * @param {number} [props.string]  número da corda (1–6) para o glifo circulado
 * @param {Node} [props.stringLabel] ex.: “Corda 5”
 * @param {string} props.note      ex.: “Lá”, “Fá♯”
 * @param {number} [props.octave]
 * @param {Node} [props.frequency] ex.: “109,5 Hz · Alvo: 110,0 Hz”
 */
export function TunerReadout({ string, stringLabel, note, octave, frequency, className }) {
  return html`<div class=${cx('tn-readout', className)} aria-live="polite">
    ${(string || stringLabel) && html`<span class="tn-readout__string">
      ${string && html`<span class="tn-glyph" aria-hidden="true">
        ${SMUFL.string(string)}
      </span>`}
      ${stringLabel && html`<span class="label">${stringLabel}</span>`}
    </span>`}
    <span class="tn-readout__note">
      <${MusicText}>${note}</${MusicText}>
      ${octave != null && html`<sub class="cl-num">${octave}</sub>`}
    </span>
    ${frequency && html`<span class="tn-readout__hz meta cl-num">${frequency}</span>`}
  </div>`
}

const TICKS = Array.from({ length: 21 }, (_, i) => i * 5)

/**
 * Medidor de cents de −50 a +50, com zona de afinado em ±5 e agulha.
 *
 * @param {object} props
 * @param {number} props.cents
 * @param {string} props.valueText  texto acessível (ex.: “8 cents abaixo”)
 * @param {[Node, Node, Node]} props.labels  ex.: ['Baixo', 'Afinado', 'Alto']
 * @param {string[]} [props.numbers]  números sob a escala (padrão −50 −25 0 +25 +50)
 * @param {boolean} [props.idle]  sem leitura (nenhum som): esconde a agulha
 */
export function CentsMeter({ cents, valueText, labels, numbers = ['−50', '−25', '0', '+25', '+50'], idle, className }) {
  const clamped = Math.max(-50, Math.min(50, cents ?? 0))
  return html`<div class=${cx('tn-meter', idle && 'tn-meter--idle', className)} role="meter" aria-valuemin=${-50} aria-valuemax=${50} aria-valuenow=${Math.round(clamped)} aria-valuetext=${valueText} aria-label=${valueText}>
    <div class="tn-meter__labels label" aria-hidden="true">
      ${labels.map((l, i) => html`<span key=${i}>${l}</span>`)}
    </div>
    <div class="tn-meter__scale" aria-hidden="true">
      <span class="tn-meter__zone" />
      ${TICKS.map((p) => html`<span key=${p} class=${cx('tn-tick', p % 25 === 0 && 'tn-tick--major')} style=${{ left: `${p}%` }} />`)}
      <span class="tn-needle" style=${{ left: `${50 + clamped}%` }} />
    </div>
    <div class="tn-meter__nums meta cl-num" aria-hidden="true">
      ${numbers.map((n, i) => html`<span key=${i}>${n}</span>`)}
    </div>
  </div>`
}

/**
 * Situação atual e instrução (ex.: “8 cents abaixo” / “Suba a afinação aos poucos…”).
 * @param {{ title: Node, text?: Node }} props
 */
export function TunerStatus({ title, text, className }) {
  return html`<p class=${cx('tn-status', className)}>
    <strong class="subheading">${title}</strong>
    ${text && html`<span class="body-sm tn-status__text">${text}</span>`}
  </p>`
}

/**
 * Botões das seis cordas (da 6ª à 1ª) com estado.
 *
 * @param {object} props
 * @param {Node} [props.title]  ex.: “Cordas”
 * @param {Array<{ number: number, note: string, octave?: number, label: string, state?: 'tuned'|null, stateLabel?: Node, stateIcon?: string }>} props.strings
 *        `label` acessível (ex.: “Corda 6”); `stateLabel` visível (ex.: “Afinada”, “Afinando”)
 * @param {number} [props.current]  número da corda escolhida
 * @param {(n: number) => void} [props.onSelect]
 */
export function StringSelector({ title, strings, current, onSelect, className }) {
  return html`<div class=${cx('tn-strings', className)}>
    ${title && html`<span class="label tn-strings__title">${title}</span>`}
    <ol>
      ${strings.map((s) => {
        const isCurrent = s.number === current
        const icon = s.stateIcon ?? (s.state === 'tuned' ? 'check' : null)
        return html`<li key=${s.number}>
          <button type="button" class=${cx('tn-string', s.state === 'tuned' && 'is-tuned', isCurrent && 'is-current')} aria-pressed=${isCurrent} onClick=${() => onSelect?.(s.number)}>
            <span class="tn-string__num" aria-hidden="true">
              ${SMUFL.string(s.number)}
            </span>
            <span class="tn-string__note">
              <${MusicText}>${s.note}</${MusicText}>
              ${s.octave != null && html`<sub class="cl-num">${s.octave}</sub>`}
            </span>
            <span class="caption tn-string__state">
              ${icon && html`<${Icon} name=${icon} size="xs" />`}
              <span class="tn-string__label">${s.stateLabel}</span>
            </span>
            <span class="visually-hidden">${s.label}</span>
          </button>
        </li>`
      })}
    </ol>
  </div>`
}
