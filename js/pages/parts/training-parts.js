import { html } from '../../view.js'
import {
  ChoiceList,
  FieldGroup,
  RoundHistory,
  SegmentedControl,
  TrainingStats,
} from '../../components/index.js'
import { useI18n } from '../../app/use-i18n.js'
import { roundOptions } from '../../data/training.js'

/* Peças repetidas nos treinos de ouvido e do braço (textos em `tools.training`). */

/** “Rodadas desta sessão” + placar (Acertos, Sequência, Recorde). `done`: sessão encerrada. */
export function SessionSummary({ total, results, stats, done }) {
  const { t } = useI18n()
  return html`
    <${RoundHistory}
      label=${t('tools.training.history')}
      total=${total}
      results=${results}
      done=${done}
      itemLabel=${(n, state) => (state === 'now' ? String(n) : t(`tools.training.historyItem.${state}`, { n }))}
    />
    <${TrainingStats}
      items=${[
        { label: t('tools.training.hits'), value: stats.hits, of: stats.of },
        { label: t('tools.training.streak'), value: stats.streak },
        { label: t('tools.training.best'), value: stats.best },
      ]}
    />
  `
}

/** Escolha exclusiva compacta com rótulo de campo, ocupando a largura (Rodadas, Notas, Direção…). */
export function SegField({ legend, options, value, onChange }) {
  return html`<${FieldGroup} legend=${legend}>
    <${SegmentedControl} options=${options} value=${value} onChange=${onChange} label=${legend} fullWidth />
  </${FieldGroup}>`
}

/** Lista de níveis + “Rodadas por sessão” (rounds é opcional). */
export function LevelPicker({ label, levels, level, onLevelChange, rounds, onRoundsChange }) {
  const { t } = useI18n()
  return html`
    <${ChoiceList} label=${label} options=${levels} value=${level} onChange=${onLevelChange} />
    ${rounds != null && html`<${SegField} legend=${t('tools.training.rounds')} options=${roundOptions} value=${rounds} onChange=${onRoundsChange} />`}
  `
}
