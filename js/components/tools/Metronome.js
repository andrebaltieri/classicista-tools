import { html, useId } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { SMUFL } from '../../lib/smufl.js'
import { SUBDIVISION_GLYPHS } from '../../lib/music.js'
import { Button, Input, RangeSlider } from '../ui/index.js'

/**
 * Leitura do metrônomo: nome do andamento (Edwin), BPM grande e “♩ = N”.
 *
 * @param {object} props
 * @param {Node} [props.tempoName] ex.: “Adagio”
 * @param {number} props.bpm
 * @param {Node} [props.unit='BPM']
 * @param {string} [props.mmLabel]  texto acessível da indicação (ex.: “72 BPM”)
 */
export function MetronomeReadout({ tempoName, bpm, unit = 'BPM', mmLabel, className }) {
  return html`<div class=${cx('mt-readout', className)}>
    ${tempoName && html`<span class="mt-tempo-mark">${tempoName}</span>`}
    <span class="mt-bpm cl-num">
      ${bpm}
      <span class="mt-bpm__unit">${unit}</span>
    </span>
    <span class="mt-mm" aria-label=${mmLabel} role=${mmLabel ? 'img' : undefined}>
      <span class="mt-mm__note" aria-hidden="true">
        ${SMUFL.noteQuarterUp}
      </span>${' '}
      = <span class="cl-num">${bpm}</span>
    </span>
  </div>`
}

/**
 * Quadrados dos tempos do compasso; o primeiro é maior (acento), o atual fica cheio.
 *
 * @param {object} props
 * @param {number} props.beats
 * @param {number} [props.current]  tempo atual (1…beats); 0 = parado
 * @param {boolean} [props.accent=true]
 * @param {(beat: number, total: number) => string} props.beatLabel  ex.: (b, t) => `Tempo ${b} de ${t}`
 */
export function BeatIndicator({ beats, current = 0, accent = true, beatLabel, className }) {
  return html`<ol class=${cx('mt-beats', className)} aria-label=${current ? beatLabel(current, beats) : undefined}>
    ${Array.from({ length: beats }, (_, i) => {
      const b = i + 1
      return html`<li key=${b} class=${cx('mt-beat', accent && b === 1 && 'is-accent', current && b < current && 'is-past', b === current && 'is-now')}>
        <span class="visually-hidden">${beatLabel(b, beats)}</span>
        <span class="meta cl-num" aria-hidden="true">
          ${b}
        </span>
      </li>`
    })}
  </ol>`
}

/**
 * Andamento: − , controle deslizante com os extremos e + .
 *
 * @param {object} props
 * @param {number} props.bpm
 * @param {(bpm: number) => void} props.onChange
 * @param {number} [props.min=30]
 * @param {number} [props.max=240]
 * @param {string} props.label           ex.: “Andamento”
 * @param {string} props.decrementLabel  ex.: “Diminuir 1 BPM”
 * @param {string} props.incrementLabel  ex.: “Aumentar 1 BPM”
 * @param {string} [props.valueText]
 */
export function TempoSlider({ bpm, onChange, min = 30, max = 240, label, decrementLabel, incrementLabel, valueText, className }) {
  const set = (v) => onChange?.(Math.min(max, Math.max(min, v)))
  return html`<div class=${cx('mt-controls', className)}>
    <${Button} icon="minus" label=${decrementLabel} onClick=${() => set(bpm - 1)} disabled=${bpm <= min} />
    <${RangeSlider} size="lg" value=${bpm} min=${min} max=${max} onChange=${set} label=${label} valueText=${valueText} ends=${[min, max]} />
    <${Button} icon="plus" label=${incrementLabel} onClick=${() => set(bpm + 1)} disabled=${bpm >= max} />
  </div>`
}

/**
 * Tocar/Parar (largo) e “Tocar no ritmo” (tap tempo), com dica embaixo.
 *
 * @param {object} props
 * @param {boolean} props.playing
 * @param {() => void} props.onPlayToggle
 * @param {Node} props.playLabel  ex.: “Tocar”
 * @param {Node} props.stopLabel  ex.: “Parar”
 * @param {Node} [props.tapLabel] ex.: “Tocar no ritmo”
 * @param {() => void} [props.onTap]
 * @param {Node} [props.tapHint]  ex.: “Toque 4 vezes no ritmo que você quer.”
 */
export function TransportButtons({ playing, onPlayToggle, playLabel, stopLabel, tapLabel, onTap, tapHint, className }) {
  return html`
    <div class=${cx('mt-actions', className)}>
      <${Button} variant="primary" className="mt-play" icon=${playing ? 'stop' : 'play'} onClick=${onPlayToggle}>
        ${playing ? stopLabel : playLabel}
      </${Button}>
      ${tapLabel && html`<${Button} className="mt-tap" icon="hand-tap" onClick=${onTap}>
        ${tapLabel}
      </${Button}>`}
    </div>
    ${tapHint && html`<p class="caption mt-tap-hint">${tapHint}</p>`}
  `
}

/**
 * Indicações de andamento (Largo, Adagio…) como botões; a atual fica invertida.
 *
 * @param {object} props
 * @param {Node} [props.title] ex.: “Andamentos”
 * @param {Array<{ name: string, range: string, bpm: number }>} props.presets  `bpm` é o valor aplicado ao escolher
 * @param {string} [props.current]  nome do andamento atual
 * @param {(preset: object) => void} [props.onSelect]
 */
export function TempoPresets({ title, presets, current, onSelect, className }) {
  return html`<div class=${cx('tn-strings', className)}>
    ${title && html`<span class="label tn-strings__title">${title}</span>`}
    <ol class="mt-tempi">
      ${presets.map((p) => {
        const isCurrent = p.name === current
        return html`<li key=${p.name}>
          <button type="button" class=${cx('mt-tempo', isCurrent && 'is-current')} aria-pressed=${isCurrent} onClick=${() => onSelect?.(p)}>
            <span class="mt-tempo__name">${p.name}</span>
            <span class="meta cl-num">${p.range}</span>
          </button>
        </li>`
      })}
    </ol>
  </div>`
}

/**
 * Subdivisão do tempo (radios com a figura em Bravura).
 *
 * @param {object} props
 * @param {Node} props.legend  ex.: “Subdivisão”
 * @param {Array<{ value: 'quarter'|'eighth'|'triplet'|'sixteenth'|string, label: Node, glyph?: string, tuplet?: number }>} props.options
 *        `glyph` padrão vem de SUBDIVISION_GLYPHS; tercina mostra “3” sobrescrito
 * @param {string} props.value
 * @param {(v: string) => void} props.onChange
 */
export function SubdivisionPicker({ legend, options, value, onChange, name, className }) {
  const autoName = useId()
  return html`<fieldset class=${cx('mt-fieldset', className)}>
    <legend class="cl-field__label">${legend}</legend>
    <div class="mt-subs">
      ${options.map((o) => {
        const tuplet = o.tuplet ?? (o.value === 'triplet' ? 3 : null)
        return html`<label key=${o.value} class="mt-sub">
          <input type="radio" name=${name ?? autoName} value=${o.value} checked=${value === o.value} onChange=${() => onChange?.(o.value)} />
          <span>
            <span class="mt-sub__glyph" aria-hidden="true">
              ${o.glyph ?? SUBDIVISION_GLYPHS[o.value]}
              ${tuplet && html`<sup>${tuplet}</sup>`}
            </span>
            <span class="caption">${o.label}</span>
          </span>
        </label>`
      })}
    </div>
  </fieldset>`
}

/**
 * Subir o andamento aos poucos: aumentar X BPM a cada Y compassos até Z.
 *
 * @param {object} props
 * @param {{ step: number, every: number, target: number }} props.value
 * @param {(v: { step: number, every: number, target: number }) => void} props.onChange
 * @param {{ increase: string, every: string, until: string, bpm: string, bars: string }} props.labels
 *        ex.: { increase: 'Aumentar', every: 'a cada', until: 'até', bpm: 'BPM', bars: 'compassos' }
 * @param {Node} [props.summary]  ex.: “De 72 a 96 BPM, subindo 4 BPM a cada 8 compassos.”
 * @param {Node} [props.actionLabel] ex.: “Ativar” / “Desativar”
 * @param {() => void} [props.onAction]
 * @param {boolean} [props.active]  deixa o botão pressionado
 */
export function TempoRamp({ value, onChange, labels, summary, actionLabel, onAction, active, className }) {
  const field = (key, before, after, min, max) => html`<label>
    <span class="caption">${before}</span>
    <${Input} className="cl-num" type="number" inputMode="numeric" min=${min} max=${max} value=${value[key]} onChange=${(e) => onChange?.({ ...value, [key]: Number(e.target.value) })} />
    <span class="caption">${after}</span>
  </label>`
  return html`
    <div class=${cx('mt-ramp', className)}>
      ${field('step', labels.increase, labels.bpm, 1, 40)}
      ${field('every', labels.every, labels.bars, 1, 64)}
      ${field('target', labels.until, labels.bpm, 30, 240)}
    </div>
    ${summary && html`<p class="meta cl-num mt-ramp__summary">${summary}</p>`}
    ${actionLabel && html`<${Button} size="sm" className="mt-ramp__btn" pressed=${active} onClick=${onAction}>
      ${actionLabel}
    </${Button}>`}
  `
}
