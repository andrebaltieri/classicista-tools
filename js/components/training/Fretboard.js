import { html, useId } from '../../view.js'
import { cx } from '../../lib/cx.js'
import { MusicText } from '../ui/index.js'

const DEFAULT_INLAYS = { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 }

/**
 * Pergunta do treino do braço: “Encontre / Sol / na 4ª corda” e, opcionalmente, a nota na pauta.
 *
 * @param {object} props
 * @param {Node} props.label   ex.: “Encontre”
 * @param {string} props.note             ex.: “Sol”, “Fá♯” (acidentes viram glifos)
 * @param {Node} [props.where] ex.: “na 4ª corda”
 * @param {string} [props.noteId]         id do h2 (para aria-labelledby do painel)
 * @param {Node} [props.staff] SVG da pauta (components/music)
 * @param {Node} [props.staffCaption] ex.: “Na pauta”
 */
export function FretboardPrompt({ label, note, where, noteId, staff, staffCaption, className }) {
  return html`<div class=${cx('fb-ask', className)}>
    <div class="fb-ask__text">
      <span class="label">${label}</span>
      <h2 class="fb-ask__note" id=${noteId}>
        <${MusicText}>${note}</${MusicText}>
      </h2>
      ${where && html`<span class="body fb-ask__where">${where}</span>`}
    </div>
    ${staff && html`<figure class="fb-ask__staff">
      ${staffCaption && html`<figcaption class="label">${staffCaption}</figcaption>`}
      ${staff}
    </figure>`}
  </div>`
}

const samePos = (a, b) => a != null && b != null && a.string === b.string && a.fret === b.fret

/**
 * Braço do violão clicável (radiogroup). Horizontal no desktop, vertical no celular (≤ 720 px).
 * Cordas numeradas de 1 (Mi agudo, em cima) a 6; casa 0 = corda solta.
 *
 * @param {object} props
 * @param {string[]} props.strings   nomes das cordas soltas, da 1ª à 6ª (ex.: ['Mi','Si','Sol','Ré','Lá','Mi'])
 * @param {number} [props.frets=12]
 * @param {(string: number, fret: number) => string} props.noteName   nome da nota na casa (aparece ao marcar)
 * @param {(string: number, fret: number) => string} props.cellLabel  texto acessível (ex.: “4ª corda, casa 5”)
 * @param {{ string: number, fret: number } | null} [props.picked]    casa escolhida
 * @param {(pos: { string: number, fret: number }) => void} [props.onPick]
 * @param {{ string: number, fret: number } | Array<{ string: number, fret: number }>} [props.answer]  casa(s) certa(s), reveladas depois da escolha
 * @param {number} [props.targetString]  corda pedida: destaca o rótulo
 * @param {number} [props.maxFret]       extensão do treino; casas acima ficam apagadas e desativadas
 * @param {number[]} [props.activeStrings] cordas do treino; as outras ficam apagadas e desativadas
 * @param {boolean} [props.revealed]     rodada fechada (mostra a resposta e trava o braço); padrão: há casa escolhida
 * @param {boolean} [props.showNames=true] nome da nota nas casas marcadas e reveladas
 * @param {string} props.label           aria-label (ex.: “Braço do violão”)
 * @param {Record<number, number>} [props.inlays] casa → número de marcações
 */
export function FretboardTrainer({ strings, frets = 12, noteName, cellLabel, picked, onPick, answer, targetString, maxFret, activeStrings, revealed, showNames = true, label, inlays = DEFAULT_INLAYS, name, className }) {
  const autoName = useId()
  const groupName = name ?? autoName
  const answers = answer == null ? [] : Array.isArray(answer) ? answer : [answer]
  const answered = revealed ?? picked != null
  const fretNums = Array.from({ length: frets + 1 }, (_, f) => f)
  const ratios = fretNums.slice(1).map((f) => 2 ** (-(f - 1) / 12))
  const style = {
    '--cols': ratios.map((r) => `${r.toFixed(3)}fr`).join(' '),
    '--rows': ratios.map((r) => `${Math.round(52 * r)}px`).join(' '),
  }
  const isOut = (f) => maxFret != null && f > maxFret

  return html`<div class=${cx('fb-scroll', className)}>
    <div class=${cx('fb-board', answered && 'is-answered', !showNames && 'no-names')} role="radiogroup" aria-label=${label} style=${style}>
      ${strings.map((open, i) => {
        const s = i + 1
        return html`<span key=${`l${s}`} class=${cx('fb-label', targetString === s && 'is-target')} style=${{ '--r': s, '--c': 1, '--mr': 1, '--mc': 7 - s }}>
          <span class="fb-label__n cl-num">${s}</span>
          <span class="fb-label__name">
            <${MusicText}>${open}</${MusicText}>
          </span>
        </span>`
      })}
      ${strings.map((_, i) => {
        const s = i + 1
        return fretNums.map((f) => {
          const pos = { string: s, fret: f }
          const out = isOut(f) || (activeStrings != null && !activeStrings.includes(s))
          return html`<label
            key=${`c${s}-${f}`}
            class=${cx('fb-cell', `fb-s${s}`, f === 0 && 'fb-open', out && 'is-out', answers.some((a) => samePos(a, pos)) && 'is-answer')}
            style=${{ '--r': s, '--c': f + 2, '--mr': f + 2, '--mc': 7 - s }}
          >
            <input
              type="radio"
              name=${groupName}
              aria-label=${cellLabel(s, f)}
              checked=${samePos(picked, pos)}
              disabled=${out || (answered && !samePos(picked, pos))}
              onChange=${() => onPick?.(pos)}
            />
            <span class="fb-dot" aria-hidden="true">
              <span class="fb-dot__name">
                <${MusicText}>${noteName(s, f)}</${MusicText}>
              </span>
            </span>
          </label>`
        })
      })}
      ${fretNums.map((f) => html`<span key=${`n${f}`} class=${cx('fb-num', isOut(f) && 'is-out')} style=${{ '--r': 7, '--c': f + 2, '--mr': f + 2, '--mc': 7 }} aria-hidden="true">
        <span class="cl-num">${f === 0 ? '' : f}</span>
        <span class="fb-inlay">
          ${Array.from({ length: inlays[f] ?? 0 }, (_, k) => html`<i key=${k} />`)}
        </span>
      </span>`)}
    </div>
  </div>`
}
