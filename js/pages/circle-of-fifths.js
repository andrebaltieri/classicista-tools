import { html, useCallback, useEffect, useMemo, useRef, useState } from '../view.js'
import { useSearchParams } from '../app/use-search-params.js'
import {
  Box,
  Button,
  Callout,
  CircleLegend,
  CircleOfFifths,
  DegreeList,
  MusicText,
  PageBody,
  PageHeader,
  Panel,
  ScaleNotes,
  SegmentedControl,
  SplitLayout,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import { circleIndexOf, circleKeys, keyData, noteSlug, scaleMidis } from '../data/theory.js'
import { noteNames } from '../lib/note-names.js'
import { playSequence, synthSupported } from '../lib/synth.js'

const DEFAULT_INDEX = 1 // Sol maior
const NOTE_INTERVAL = 0.38 // segundos entre as notas da escala

/** Tonalidade da URL (?key=f-sharp&mode=minor); sem parâmetro válido, Sol maior. */
function readKey(params) {
  const mode = params.get('mode') === 'minor' ? 'minor' : 'major'
  const index = circleIndexOf(params.get('key'), mode)
  return index < 0 ? { index: DEFAULT_INDEX, mode: 'major' } : { index, mode }
}

/** Grau da escala (0–6) que soa na nota i da sequência que sobe uma oitava e desce. */
const degreeAt = (i, length) => (i < length / 2 ? i : length - 1 - i) % 7

/** Ciclo de quintas: tonalidades, armaduras, campo harmônico e escala tocada. */
function Fifths() {
  const { t, language } = useI18n()
  const [params, setParams] = useSearchParams()
  const { index: selected, mode } = readKey(params)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playing, setPlaying] = useState(null) // grau da escala soando agora, ou null
  const stopRef = useRef(null)

  const names = useMemo(() => noteNames(t, language), [t, language])
  const info = keyData(selected, mode)
  const other = mode === 'major' ? 'minor' : 'major'
  const keyName = names.key(info.tonic, mode)

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setIsPlaying(false)
    setPlaying(null)
  }, [])

  // Para o som ao trocar de tonalidade e ao sair da tela.
  useEffect(() => stop, [selected, mode, stop])

  const select = (index, m) => {
    setParams({ key: noteSlug(circleKeys[index][m]), mode: m }, { replace: true })
  }

  const play = () => {
    if (stopRef.current) return stop()
    const midis = scaleMidis(selected, mode)
    setIsPlaying(true)
    stopRef.current = playSequence(midis, {
      interval: NOTE_INTERVAL,
      onNote: (i) => setPlaying(degreeAt(i, midis.length)),
      onEnd: () => {
        stopRef.current = null
        setIsPlaying(false)
        setPlaying(null)
      },
    })
  }

  const ringKeys = circleKeys.map((k) => ({
    major: names.note(k.major),
    minor: names.chord(k.minor, 'minor'),
    signature: k.signature,
    majorLabel: names.key(k.major, 'major'),
    minorLabel: names.key(k.minor, 'minor'),
  }))

  const count = info.accidentals.length
  const signature =
    count === 0
      ? t('tools.fifths.signature.none')
      : t(`tools.fifths.signature.${info.sign === '♯' ? 'sharp' : 'flat'}${count === 1 ? 'One' : 'Other'}`, {
          count,
          notes: info.accidentals.map(names.note).join(', '),
        })

  const degrees = info.degrees.map((d) => ({
    roman: d.roman,
    chord: names.chord(d.root, d.quality),
    name: t(`tools.fifths.degrees.${mode}.${d.degree}`),
    tonic: d.tonic,
  }))

  const scaleId = mode === 'major' ? 'major' : 'natural-minor'
  const canPlay = synthSupported()

  return html`
    <${PageHeader}
      title=${t('tools.fifths.title')}
      lead=${t('tools.fifths.lead')}
      crumbs=${[
        { label: t('tools.title'), href: paths.tools },
        { label: t('tools.fifths.title') },
      ]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody}>
      <${SplitLayout}
        sticky
        asideLabel=${keyName}
        aside=${html`
          <${Box} className="tools-key" titleId="cf-key" roomy>
            <h2 class="heading" id="cf-key">
              <${MusicText}>${keyName}</${MusicText}>
            </h2>
            <ul class="tools-facts body-sm">
              <li>
                <${MusicText}>${signature}</${MusicText}>
              </li>
              <li>
                <${MusicText}>${t(`tools.fifths.relative.${mode}`, { key: names.key(info.relative, other) })}</${MusicText}>
              </li>
            </ul>
            <${ScaleNotes} title=${t('tools.fifths.scale')} notes=${info.scale.map(names.note)} active=${playing ?? undefined} />
            <div class="tools-actions">
              <${Button}
                size="sm"
                icon=${isPlaying ? 'stop' : 'speaker-high'}
                onClick=${play}
                disabled=${!canPlay}
                title=${canPlay ? undefined : t('tools.fifths.noAudio')}
              >
                ${isPlaying ? t('tools.fifths.stop') : t('tools.fifths.play')}
              </${Button}>
              <${Button} size="sm" icon="grid-four" href=${paths.scalesOf(noteSlug(info.tonic), scaleId)}>
                ${t('tools.fifths.fretboard')}
              </${Button}>
            </div>
          </${Box}>
          <${Box} title=${t('tools.fifths.field')} titleId="cf-field" roomy>
            <${DegreeList} degrees=${degrees} label=${t('tools.fifths.field')} />
          </${Box}>
          <${Callout} title=${t('tools.fifths.neighborsTitle')}>
            <${MusicText}>
              ${t('tools.fifths.neighbors', {
                prev: names.key(info.prev, mode),
                next: names.key(info.next, mode),
                four: mode === 'major' ? 'IV' : 'iv',
                five: mode === 'major' ? 'V' : 'v',
              })}
            </${MusicText}>
          </${Callout}>
        `}
      >
        <${Panel}
          tight
          className="tools-panel-wrap"
          aria-label=${t('tools.fifths.title')}
          top=${html`
            <${SegmentedControl}
              options=${[
                { value: 'major', label: t('tools.fifths.modes.major') },
                { value: 'minor', label: t('tools.fifths.modes.minor') },
              ]}
              value=${mode}
              onChange=${(m) => select(selected, m)}
              label=${t('tools.fifths.modesLabel')}
            />
            <span class="caption tools-rings">${t('tools.fifths.rings')}</span>
          `}
        >
          <${CircleOfFifths}
            keys=${ringKeys}
            selected=${selected}
            mode=${mode}
            onSelect=${({ index, mode: m }) => select(index, m)}
            label=${t('tools.fifths.circleLabel', { key: keyName })}
          />
          <${CircleLegend} selectedLabel=${t('tools.fifths.legendSelected')} fieldLabel=${t('tools.fifths.legendField')} />
        </${Panel}>
      </${SplitLayout}>
    </${PageBody}>
  `
}

startPage('fifths', Fifths)
