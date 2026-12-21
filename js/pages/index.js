import { html, useState } from '../view.js'
import { PageBody, PageHeader, Section, ToolCard, ToolGrid } from '../components/index.js'
import { startPage } from '../app/start-page.js'
import { TOOL_GROUPS } from '../app/tool-list.js'
import { useI18n } from '../app/use-i18n.js'
import { voicingCount } from '../data/chords.js'
import { earRecord } from '../lib/ear-training.js'
import { fretboardRecord } from '../lib/fretboard-training.js'
import { readMetronomeSettings } from '../lib/metronome.js'
import { readingRecord } from '../lib/reading-training.js'

const CHORD_SHAPES = voicingCount()

/** Ferramentas: treinos, consultas, afinador e metrônomo. */
function Tools() {
  const { t } = useI18n()
  const [lastMetronome] = useState(readMetronomeSettings)
  const [records] = useState(() => ({ ear: earRecord(), reading: readingRecord(), fretboard: fretboardRecord() }))
  const metaOf = (key) => {
    if (key === 'chords') return t('tools.items.chords.meta', { count: CHORD_SHAPES })
    if (key in records) {
      const record = records[key]
      return record === 0 ? t(`tools.items.${key}.metaNew`) : record === 1 ? t(`tools.items.${key}.metaOne`) : t(`tools.items.${key}.meta`, { count: record })
    }
    if (key !== 'metronome') return t(`tools.items.${key}.meta`)
    return lastMetronome ? t('tools.items.metronome.meta', lastMetronome) : t('tools.items.metronome.metaNew')
  }
  return html`
    <${PageHeader}
      title=${t('tools.title')}
      lead=${t('tools.lead')}
    />
    <${PageBody}>
      ${TOOL_GROUPS.map((group) => html`<${Section}
        key=${group.key}
        title=${t(`tools.groups.${group.key}.title`)}
        titleId=${`tools-${group.key}`}
        description=${t(`tools.groups.${group.key}.description`)}
      >
        <${ToolGrid} three=${group.three}>
          ${group.tools.map(({ key, href, icon }) => html`<${ToolCard}
            key=${key}
            href=${href}
            icon=${icon}
            name=${t(`tools.items.${key}.name`)}
            description=${t(`tools.items.${key}.description`)}
            meta=${metaOf(key)}
          />`)}
        </${ToolGrid}>
      </${Section}>`)}
    </${PageBody}>
  `
}

startPage('tools', Tools)
