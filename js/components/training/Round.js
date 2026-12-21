import { html } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { Button, Icon, Tag } from '../ui/index.js'

/**
 * Linha de cima do painel do treino: “Rodada 7 de 20” + etiqueta do nível.
 * Use dentro de <Panel top={…}> ou sozinho.
 *
 * @param {object} props
 * @param {Node} props.text  ex.: “Rodada 7 de 20” (já traduzido)
 * @param {Node} [props.tag] ex.: “Avançado · 5 s”
 */
export function RoundHeader({ text, tag }) {
  return html`
    <span class="meta cl-num">${text}</span>
    ${tag && html`<${Tag} variant="muted">${tag}</${Tag}>`}
  `
}

/**
 * Bloco da pergunta: título (h2) seguido de ouvir/tempo.
 *
 * @param {object} props
 * @param {Node} props.title  ex.: “Que nota é esta?”
 * @param {string} [props.titleId]
 */
export function TrainingAsk({ title, titleId, className, children }) {
  return html`<div class=${cx('ea-ask', className)}>
    <h2 class="heading" id=${titleId}>
      ${title}
    </h2>
    ${children}
  </div>`
}

/**
 * Botão grande de ouvir (72 px) + botão “Ouvir de novo” + dica.
 *
 * @param {object} props
 * @param {() => void} props.onPlay
 * @param {string} props.replayLabel  texto do botão menor e title do grande (ex.: “Ouvir de novo”)
 * @param {Node} [props.hint]
 * @param {string} [props.icon='speaker-high']
 * @param {boolean} [props.disabled]
 */
export function ListenButton({ onPlay, replayLabel, hint, icon = 'speaker-high', disabled, className }) {
  return html`<div class=${cx('ea-listen', className)}>
    <!-- O botão grande é atalho visual; o acessível é o “Ouvir de novo” ao lado (evita dois controles iguais no leitor de tela). -->
    <button type="button" class="ea-listen__btn" aria-hidden="true" tabindex=${-1} title=${replayLabel} onClick=${onPlay} disabled=${disabled}>
      <${Icon} name=${icon} size="lg" />
    </button>
    <div class="ea-listen__text">
      <${Button} size="sm" icon=${icon} onClick=${onPlay} disabled=${disabled}>
        ${replayLabel}
      </${Button}>
      ${hint && html`<p class="caption ea-listen__hint">${hint}</p>`}
    </div>
  </div>`
}

/**
 * Tempo para responder. Com `free`, mostra ∞ e o texto “Sem limite de tempo”.
 *
 * @param {object} props
 * @param {Node} props.label    ex.: “Tempo para responder”
 * @param {Node} [props.value]  tempo restante já formatado (ex.: “3,2”)
 * @param {string} [props.unit='s']
 * @param {number} [props.progress]  0–1, largura da barra
 * @param {boolean} [props.stopped]  depois da resposta: barra e número apagados
 * @param {boolean} [props.free]
 * @param {Node} [props.freeText]
 * @param {string} [props.ariaLabel] ex.: “Tempo para responder: 3,2 s”
 */
export function AnswerTimer({ label, value, unit = 's', progress = 0, stopped, free, freeText, ariaLabel, className }) {
  if (free) {
    return html`<div class=${cx('ea-timer is-free', className)}>
      <span class="label muted">${label}</span>
      <span class="ea-timer__free body">
        ∞ <span class="body-sm muted">${freeText}</span>
      </span>
    </div>`
  }
  const pct = Math.max(0, Math.min(1, progress)) * 100
  return html`<div class=${cx('ea-timer', stopped && 'is-stopped', className)} role="timer" aria-label=${ariaLabel}>
    <div class="ea-timer__head">
      <span class="label muted">${label}</span>
      <span class="ea-timer__val cl-num" aria-hidden=${ariaLabel ? true : undefined}>
        ${value}
        <span class="ea-timer__unit"> ${unit}</span>
      </span>
    </div>
    <div class="ea-timer__track" aria-hidden="true">
      <div class="ea-timer__bar" style=${{ width: `${pct}%` }} />
    </div>
  </div>`
}

/**
 * Resultado da rodada (role="status").
 *
 * @param {object} props
 * @param {boolean} props.correct
 * @param {Node} props.title     ex.: “Certo” / “Não foi dessa vez”
 * @param {Node} [props.children] explicação
 * @param {Node} [props.actions] botões (ex.: “Ouvir os dois”, “Próxima rodada”)
 */
export function RoundResult({ correct, title, children, actions, className }) {
  return html`<div class=${cx('ea-result', className)} role="status">
    <span class="ea-result__icon">
      <${Icon} name=${correct ? 'check-circle' : 'x-circle'} />
    </span>
    <div class="ea-result__text">
      <p class="subheading">${title}</p>
      ${children && html`<p class="body-sm muted">${children}</p>`}
    </div>
    ${actions && html`<div class="ea-result__btns">${actions}</div>`}
  </div>`
}

/**
 * Dica mostrada antes da resposta.
 *
 * @param {object} props
 * @param {string} [props.icon='hand-tap']
 */
export function TrainingHint({ icon = 'hand-tap', className, children }) {
  return html`<p class=${cx('body-sm ea-hint', className)}>
    <${Icon} name=${icon} size="sm" />
    <span>${children}</span>
  </p>`
}

/**
 * Área com aria-live onde ficam a dica ou o resultado (altura mínima fixa para não pular).
 */
export function TrainingMessages({ className, children }) {
  return html`<div class=${cx('ea-msgs', className)} aria-live="polite">
    ${children}
  </div>`
}

/**
 * Rodapé: resultado da rodada anterior e botões Pular / Encerrar.
 *
 * @param {object} props
 * @param {{ correct: boolean, text: Node }} [props.previous]
 * @param {string} [props.skipLabel]  ex.: “Pular”
 * @param {() => void} [props.onSkip]
 * @param {string} [props.endLabel]   ex.: “Encerrar sessão”
 * @param {() => void} [props.onEnd]
 */
export function TrainingFooter({ previous, skipLabel, onSkip, endLabel, onEnd, className, children }) {
  return html`<div class=${cx('ea-foot', className)}>
    ${previous ? html`<p class="body-sm ea-prev">
      <${Icon} name=${previous.correct ? 'check-circle' : 'x-circle'} size="sm" />
      <span>${previous.text}</span>
    </p>` : html`<span />`}
    <div class="ea-foot__btns">
      ${skipLabel && html`<${Button} size="sm" variant="ghost" icon="skip-forward" onClick=${onSkip}>
        ${skipLabel}
      </${Button}>`}
      ${endLabel && html`<${Button} size="sm" variant="ghost" icon="flag-checkered" onClick=${onEnd}>
        ${endLabel}
      </${Button}>`}
      ${children}
    </div>
  </div>`
}

/**
 * Histórico das rodadas da sessão em quadrados.
 *
 * @param {object} props
 * @param {Node} props.label  ex.: “Rodadas desta sessão”
 * @param {number} props.total          10 ou 20
 * @param {Array<'ok'|'bad'>} props.results  rodadas já tocadas, em ordem
 * @param {(n: number, state: 'ok'|'bad'|'now'|'todo') => string} props.itemLabel  texto acessível de cada quadrado (ex.: “3: errou”)
 * @param {boolean} [props.done]  sessão encerrada: nenhuma rodada fica marcada como a atual
 */
export function RoundHistory({ label, total, results, itemLabel, done, className }) {
  const current = done ? -1 : results.length
  return html`<div class=${cx('ea-hist', className)}>
    <span class="label">${label}</span>
    <ol class="ea-hist__list" style=${{ '--n': total }}>
      ${Array.from({ length: total }, (_, i) => {
        const state = i < results.length ? results[i] : i === current ? 'now' : 'todo'
        return html`<li key=${i} class=${cx('ea-hist__c', state !== 'todo' && `is-${state}`)} aria-current=${state === 'now' ? 'step' : undefined}>
          <span class="visually-hidden">${itemLabel(i + 1, state)}</span>
          ${state === 'bad' && html`<${Icon} name="x" />`}
        </li>`
      })}
    </ol>
  </div>`
}

/**
 * Placar da sessão (Acertos 5/6, Sequência, Recorde).
 *
 * @param {object} props
 * @param {Array<{ label: Node, value: Node, of?: Node }>} props.items  `of` mostra “/total” apagado
 */
export function TrainingStats({ items, className }) {
  return html`<dl class=${cx('ea-stats', className)} style=${items.length !== 3 ? { '--n': items.length } : undefined}>
    ${items.map((it, i) => html`<div key=${i}>
      <dt class="label">${it.label}</dt>
      <dd class="cl-num">
        ${it.value}
        ${it.of != null && html`<span class="ea-stats__of">/${it.of}</span>`}
      </dd>
    </div>`)}
  </dl>`
}
