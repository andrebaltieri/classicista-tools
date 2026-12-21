import { html, useEffect, useState } from '../view.js'
import {
  Box,
  Button,
  Callout,
  CentsMeter,
  Icon,
  PageBody,
  PageHeader,
  Panel,
  SegmentedControl,
  SelectField,
  SplitLayout,
  Stepper,
  StringSelector,
  TunerReadout,
  TunerStatus,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import { tunings } from '../data/tools.js'
import { centsBetween, midiOf, midiToFrequency, parsePitch } from '../lib/music.js'
import { usePitchDetector } from '../app/use-pitch-detector.js'

const MODES = ['auto', 'string']
/** Até quantos cents de distância a corda conta como afinada. */
const IN_TUNE_CENTS = 5
/** Tempo seguido dentro da zona de afinado para marcar a corda como afinada. */
const TUNED_AFTER_MS = 700
const ACCIDENTALS = { '-1': '♭', 1: '♯' }

/** Cordas da afinação, da 6ª à 1ª, com a frequência-alvo para o Lá de referência dado. */
function stringsOf(tuningValue, reference) {
  const tuning = tunings.find((item) => item.value === tuningValue) ?? tunings[0]
  return tuning.strings.map((pitch, i) => {
    const { step, alter, octave } = parsePitch(pitch)
    return { number: 6 - i, step, alter: alter ?? 0, octave, target: midiToFrequency(midiOf(pitch), reference) }
  })
}

/** Corda cuja nota-alvo está mais perto da frequência (em cents). */
function nearestString(strings, frequency) {
  let best = strings[0]
  for (const s of strings) {
    if (Math.abs(centsBetween(frequency, s.target)) < Math.abs(centsBetween(frequency, best.target))) best = s
  }
  return best
}

/** Afinador: escuta o microfone e compara com a corda-alvo. */
function Tuner() {
  const { t, language } = useI18n()
  const { status, frequency, start, stop } = usePitchDetector()
  const [current, setCurrent] = useState(6)
  const [mode, setMode] = useState('auto')
  const [tuning, setTuning] = useState(tunings[0].value)
  const [reference, setReference] = useState(440)
  const [tuned, setTuned] = useState(() => new Set())

  const strings = stringsOf(tuning, reference)

  // No modo automático, a corda acompanha o que está soando (e fica na última ouvida).
  const detected = mode === 'auto' && frequency ? nearestString(strings, frequency).number : null
  if (detected && detected !== current) setCurrent(detected)

  const selected = strings.find((s) => s.number === current) ?? strings[0]
  const cents = frequency ? centsBetween(frequency, selected.target) : null
  const inTune = cents != null && Math.abs(cents) <= IN_TUNE_CENTS
  const inTuneString = inTune ? selected.number : null

  // Afinada depois de um tempo seguido na zona; no modo corda por corda, passa para a próxima.
  useEffect(() => {
    if (inTuneString == null) return
    const id = setTimeout(() => {
      setTuned((prev) => new Set(prev).add(inTuneString))
      if (mode === 'string') {
        const next = strings.find((s) => s.number < inTuneString && !tuned.has(s.number))
        if (next) setCurrent(next.number)
      }
    }, TUNED_AFTER_MS)
    return () => clearTimeout(id)
    // `strings` e `tuned` são lidos só na hora de marcar; o timer recomeça só quando muda a corda na zona.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inTuneString, mode])

  const resetTuned = () => setTuned(new Set())
  const changeTuning = (value) => {
    setTuning(value)
    resetTuned()
  }
  const changeReference = (value) => {
    setReference(value)
    resetTuned()
  }
  const selectString = (number) => {
    setMode('string')
    setCurrent(number)
  }

  const hz = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const noteName = (s) => `${t(`music.notes.${s.step}`)}${ACCIDENTALS[s.alter] ?? ''}`
  const stringLabel = (number) => t('tools.tuner.string', { number })
  const listening = status === 'listening'

  let statusTitle
  let statusText
  if (status === 'listening' && cents != null) {
    const amount = Math.round(Math.abs(cents))
    if (inTune) {
      statusTitle = t('tools.tuner.inTune')
      statusText = t('tools.tuner.adviceInTune')
    } else if (cents < 0) {
      statusTitle = t('tools.tuner.centsFlat', { cents: amount })
      statusText = t('tools.tuner.adviceFlat')
    } else {
      statusTitle = t('tools.tuner.centsSharp', { cents: amount })
      statusText = t('tools.tuner.adviceSharp')
    }
  } else if (status === 'listening') {
    statusTitle = mode === 'string' ? t('tools.tuner.playString', { number: selected.number }) : t('tools.tuner.play')
    statusText = t('tools.tuner.playHint')
  } else {
    statusTitle = t(`tools.tuner.status.${status}.title`)
    statusText = t(`tools.tuner.status.${status}.text`)
  }

  const micLabel = {
    starting: t('tools.tuner.micStarting'),
    listening: t('tools.tuner.micOn'),
    paused: t('tools.tuner.micPaused'),
  }[status] ?? t('tools.tuner.micOff')

  let micButton = null
  if (status === 'listening' || status === 'starting') {
    micButton = html`<${Button} size="sm" icon="pause" onClick=${stop}>
      ${t('tools.tuner.pause')}
    </${Button}>`
  } else if (status === 'paused') {
    micButton = html`<${Button} size="sm" icon="play" onClick=${start}>
      ${t('tools.tuner.resume')}
    </${Button}>`
  } else if (status !== 'unsupported') {
    micButton = html`<${Button} size="sm" icon="arrow-clockwise" onClick=${start}>
      ${t('tools.tuner.retry')}
    </${Button}>`
  }

  const stringItems = strings.map((s) => ({
    number: s.number,
    octave: s.octave,
    note: noteName(s),
    label: stringLabel(s.number),
    state: tuned.has(s.number) ? 'tuned' : null,
    stateLabel: tuned.has(s.number)
      ? t('tools.tuner.tuned')
      : listening && s.number === selected.number
        ? t('tools.tuner.tuningNow')
        : null,
  }))

  return html`
    <${PageHeader}
      title=${t('tools.tuner.title')}
      lead=${t('tools.tuner.lead')}
      crumbs=${[
        { label: t('tools.title'), href: paths.tools },
        { label: t('tools.tuner.title') },
      ]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody}>
      <${SplitLayout}
        sticky
        asideLabel=${t('tools.tuner.asideLabel')}
        aside=${html`
          <${Box} title=${t('tools.tuner.settings')} titleId="tn-settings" roomy>
            <div class="cl-field tools-field">
              <span class="cl-field__label">${t('tools.tuner.mode')}</span>
              <${SegmentedControl}
                options=${MODES.map((value) => ({ value, label: t(`tools.tuner.modes.${value}`) }))}
                value=${mode}
                onChange=${setMode}
                label=${t('tools.tuner.mode')}
                fullWidth
              />
            </div>
            <${SelectField}
              label=${t('tools.tuner.tuning')}
              options=${tunings.map(({ value }) => ({ value, label: t(`tools.tuner.tunings.${value}`) }))}
              value=${tuning}
              onChange=${(e) => changeTuning(e.target.value)}
            />
            <div class="cl-field tools-field">
              <span class="cl-field__label">${t('tools.tuner.reference')}</span>
              <${Stepper}
                value=${reference}
                onChange=${changeReference}
                min=${400}
                max=${480}
                unit="Hz"
                label=${t('tools.tuner.reference')}
                decrementLabel=${t('tools.tuner.decrease')}
                incrementLabel=${t('tools.tuner.increase')}
              />
              <span class="cl-field__hint">${t('tools.tuner.referenceHint')}</span>
            </div>
          </${Box}>
          <${Callout} title=${t('tools.tuner.tipTitle')}>${t('tools.tuner.tip')}</${Callout}>
        `}
      >
        <${Panel}
          aria-label=${t('tools.tuner.title')}
          top=${html`
            <span class="tools-mic body-sm">
              <${Icon} name="microphone" size="sm" />
              ${micLabel}
            </span>
            ${micButton}
          `}
        >
          <${TunerReadout}
            string=${selected.number}
            stringLabel=${stringLabel(selected.number)}
            note=${noteName(selected)}
            octave=${selected.octave}
            frequency=${
              frequency
                ? t('tools.tuner.frequency', { frequency: hz.format(frequency), target: hz.format(selected.target) })
                : t('tools.tuner.target', { target: hz.format(selected.target) })
            }
          />
          <${CentsMeter}
            cents=${cents}
            idle=${cents == null}
            valueText=${statusTitle}
            labels=${[t('tools.tuner.meter.flat'), t('tools.tuner.meter.inTune'), t('tools.tuner.meter.sharp')]}
          />
          <${TunerStatus} title=${statusTitle} text=${statusText} />
          <${StringSelector} title=${t('tools.tuner.strings')} strings=${stringItems} current=${selected.number} onSelect=${selectString} />
        </${Panel}>
      </${SplitLayout}>
    </${PageBody}>
  `
}

startPage('tuner', Tuner)
