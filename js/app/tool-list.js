import { paths } from './paths.js'

/**
 * Ferramentas na ordem da página inicial e do menu lateral.
 * Os textos vêm de `tools.groups.<key>` e `tools.items.<key>` nas mensagens.
 */
export const TOOL_GROUPS = [
  {
    key: 'drills',
    three: true,
    tools: [
      { key: 'ear', href: paths.ear, icon: 'ear' },
      { key: 'reading', href: paths.reading, icon: 'eye' },
      { key: 'fretboard', href: paths.fretboard, icon: 'map-trifold' },
    ],
  },
  {
    key: 'reference',
    three: true,
    tools: [
      { key: 'fifths', href: paths.fifths, icon: 'chart-donut' },
      { key: 'chords', href: paths.chords, icon: 'grid-four' },
      { key: 'scales', href: paths.scales, icon: 'steps' },
    ],
  },
  {
    key: 'tuning',
    tools: [
      { key: 'tuner', href: paths.tuner, icon: 'gauge' },
      { key: 'metronome', href: paths.metronome, icon: 'metronome' },
    ],
  },
]
