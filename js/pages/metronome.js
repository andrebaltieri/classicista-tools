import { html, useEffect, useRef, useState } from '../view.js'
import {
  BeatIndicator,
  Box,
  Callout,
  Checkbox,
  Icon,
  MetronomeReadout,
  PageBody,
  PageHeader,
  Panel,
  SegmentedControl,
  SelectField,
  SplitLayout,
  SubdivisionPicker,
  TempoPresets,
  TempoRamp,
  TempoSlider,
  TransportButtons,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import { metronomeSounds, subdivisions, tempoPresets, timeSignatures } from '../data/tools.js'
import {
  DEFAULT_METRONOME,
  MAX_BPM,
  MIN_BPM,
  SECONDARY_ACCENTS,
  clampBpm,
  createMetronome,
  metronomeSupported,
  readMetronomeSettings,
  voiceSupported,
  writeMetronomeSettings,
} from '../lib/metronome.js'

/** Toques mais espaçados que isso recomeçam a contagem do “tocar no ritmo”. */
const TAP_RESET_MS = 2000
/** Quantos intervalos entram na média do “tocar no ritmo”. */
const TAP_INTERVALS = 4

const clampInt = (value, min, max) => Math.min(max, Math.max(min, Math.round(Number(value) || min)))

/** Ajustes salvos, descartando valores que o app não conhece mais. */
function initialSettings() {
  const saved = readMetronomeSettings() ?? DEFAULT_METRONOME
  const valid = (list, value, fallback) => (list.includes(value) ? value : fallback)
  return {
    ...saved,
    meter: valid(timeSignatures.map((s) => s.value), saved.meter, DEFAULT_METRONOME.meter),
    subdivision: valid(subdivisions, saved.subdivision, DEFAULT_METRONOME.subdivision),
    sound: valid(metronomeSounds, saved.sound, DEFAULT_METRONOME.sound),
    accent: saved.accent !== false,
    ramp: { ...DEFAULT_METRONOME.ramp, ...saved.ramp },
  }
}

/** Valores da subida gradual dentro dos limites (os campos aceitam qualquer número enquanto se digita). */
const sanitizeRamp = (ramp) => ({
  step: clampInt(ramp.step, 1, 40),
  every: clampInt(ramp.every, 1, 64),
  target: clampBpm(Number(ramp.target) || MIN_BPM),
})

/** Metrônomo: toca pelo Web Audio, com acento, subdivisão e subida gradual. */
function Metronome() {
  const { t, language } = useI18n()
  const [initial] = useState(initialSettings)
  const [bpm, setBpm] = useState(initial.bpm)
  const [meter, setMeter] = useState(initial.meter)
  const [subdivision, setSubdivision] = useState(initial.subdivision)
  const [accent, setAccent] = useState(initial.accent)
  const [sound, setSound] = useState(initial.sound === 'voice' && !voiceSupported() ? 'click' : initial.sound)
  const [ramp, setRamp] = useState(initial.ramp)
  const [rampOn, setRampOn] = useState(false)
  const [rampDoneAt, setRampDoneAt] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [currentBeat, setCurrentBeat] = useState(0)
  const engineRef = useRef(null)
  const taps = useRef([])
  const supported = metronomeSupported()

  const beats = timeSignatures.find((s) => s.value === meter).beats
  const tempoName = tempoPresets.find((p) => bpm >= p.min && bpm <= p.max)?.name
  const safeRamp = sanitizeRamp(ramp)
  const rampValid = safeRamp.target > bpm

  // Um motor por visita à tela; ao sair, para e solta o áudio.
  useEffect(() => {
    const metronome = createMetronome({
      onBeat: ({ beat }) => setCurrentBeat(beat),
      onTempo: setBpm,
      onRampDone: () => {
        setRampOn(false)
        setRampDoneAt(Date.now())
      },
    })
    engineRef.current = metronome
    return () => {
      metronome.dispose()
      engineRef.current = null
    }
  }, [])

  // Ajustes valem na hora, mesmo tocando (a mudança entra no próximo tempo).
  useEffect(() => {
    engineRef.current?.update({
      bpm,
      beats,
      secondary: SECONDARY_ACCENTS[meter] ?? [],
      subdivision,
      accent,
      sound,
      lang: language,
      ramp: rampOn ? safeRamp : null,
    })
    // `safeRamp` é derivado de `ramp`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm, beats, meter, subdivision, accent, sound, language, rampOn, ramp])

  useEffect(() => {
    writeMetronomeSettings({ bpm, meter, subdivision, accent, sound, ramp: safeRamp })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm, meter, subdivision, accent, sound, ramp])

  const togglePlay = () => {
    const metronome = engineRef.current
    if (!metronome || !supported) return
    if (metronome.playing) {
      metronome.stop()
      setPlaying(false)
      setCurrentBeat(0)
    } else {
      metronome.start()
      setPlaying(true)
    }
  }

  // Barra de espaço liga e desliga, fora de campos e botões (que já usam o espaço).
  const toggleRef = useRef(togglePlay)
  useEffect(() => {
    toggleRef.current = togglePlay
  })
  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== 'Space' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.target.closest?.('input, select, textarea, button, a, [role="slider"], [contenteditable="true"]')) return
      event.preventDefault()
      toggleRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const changeBpm = (value) => {
    setBpm(clampBpm(value))
    setRampDoneAt(null)
  }

  // Tocar no ritmo: média dos últimos intervalos entre toques.
  const tap = () => {
    const now = performance.now()
    const list = taps.current
    if (list.length && now - list[list.length - 1] > TAP_RESET_MS) list.length = 0
    list.push(now)
    if (list.length > TAP_INTERVALS + 1) list.shift()
    if (list.length < 2) return
    const average = (list[list.length - 1] - list[0]) / (list.length - 1)
    changeBpm(60000 / average)
  }

  const toggleRamp = () => {
    if (!rampOn && !rampValid) return
    setRampOn((on) => !on)
    setRampDoneAt(null)
  }

  let rampSummary
  if (rampDoneAt && !rampOn) rampSummary = t('tools.metronome.ramp.done', { bpm })
  else if (!rampValid && !rampOn) rampSummary = t('tools.metronome.ramp.invalid', { bpm })
  else rampSummary = t('tools.metronome.ramp.summary', { from: bpm, to: safeRamp.target, step: safeRamp.step, every: safeRamp.every })

  const soundOptions = metronomeSounds
    .filter((value) => value !== 'voice' || voiceSupported())
    .map((value) => ({ value, label: t(`tools.metronome.sounds.${value}`) }))

  return html`
    <${PageHeader}
      title=${t('tools.metronome.title')}
      lead=${t('tools.metronome.lead')}
      crumbs=${[
        { label: t('tools.title'), href: paths.tools },
        { label: t('tools.metronome.title') },
      ]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody}>
      <${SplitLayout}
        sticky
        asideLabel=${t('tools.metronome.asideLabel')}
        aside=${html`
          <${Box} title=${t('tools.metronome.settings')} titleId="mt-settings" roomy>
            <div class="cl-field tools-field">
              <span class="cl-field__label">${t('tools.metronome.meter')}</span>
              <${SegmentedControl} options=${timeSignatures} value=${meter} onChange=${setMeter} label=${t('tools.metronome.meter')} fullWidth />
            </div>
            <${SubdivisionPicker}
              legend=${t('tools.metronome.subdivision')}
              options=${subdivisions.map((value) => ({ value, label: t(`tools.metronome.subdivisions.${value}`) }))}
              value=${subdivision}
              onChange=${setSubdivision}
            />
            <${Checkbox} className="tools-accent" checked=${accent} onChange=${(e) => setAccent(e.target.checked)}>
              ${t('tools.metronome.accent')}
            </${Checkbox}>
            <${SelectField} label=${t('tools.metronome.sound')} options=${soundOptions} value=${sound} onChange=${(e) => setSound(e.target.value)} />
          </${Box}>
          <${Box} title=${t('tools.metronome.ramp.title')} titleId="mt-ramp" roomy aside=${html`<${Icon} name="trend-up" size="sm" />`}>
            <p class="body-sm tools-ramp-desc">${t('tools.metronome.ramp.description')}</p>
            <${TempoRamp}
              value=${ramp}
              onChange=${setRamp}
              labels=${{
                increase: t('tools.metronome.ramp.increase'),
                every: t('tools.metronome.ramp.every'),
                until: t('tools.metronome.ramp.until'),
                bpm: t('tools.metronome.ramp.bpm'),
                bars: t('tools.metronome.ramp.bars'),
              }}
              summary=${rampSummary}
              actionLabel=${rampOn ? t('tools.metronome.ramp.off') : t('tools.metronome.ramp.on')}
              active=${rampOn}
              onAction=${toggleRamp}
            />
          </${Box}>
        `}
      >
        <${Panel}
          aria-label=${t('tools.metronome.title')}
          top=${html`
            <span class="tools-mic body-sm" role="status">
              <span class=${playing ? 'tools-dot' : 'tools-dot tools-dot--off'} aria-hidden="true" />
              ${playing ? t('tools.metronome.playing') : t('tools.metronome.stopped')}
            </span>
            <span class="meta cl-num">${meter}</span>
          `}
        >
          ${!supported && html`<${Callout} title=${t('tools.metronome.unsupported.title')}>${t('tools.metronome.unsupported.text')}</${Callout}>`}
          <${MetronomeReadout} tempoName=${tempoName} bpm=${bpm} mmLabel=${`${bpm} BPM`} />
          <${BeatIndicator}
            beats=${beats}
            current=${playing ? currentBeat : 0}
            accent=${accent}
            beatLabel=${(beat, total) => t('tools.metronome.beat', { beat, total })}
          />
          <${TempoSlider}
            bpm=${bpm}
            onChange=${changeBpm}
            min=${MIN_BPM}
            max=${MAX_BPM}
            label=${t('tools.metronome.tempo')}
            decrementLabel=${t('tools.metronome.decrease')}
            incrementLabel=${t('tools.metronome.increase')}
            valueText=${t('tools.metronome.bpmValue', { bpm })}
          />
          <${TransportButtons}
            playing=${playing}
            onPlayToggle=${togglePlay}
            playLabel=${t('tools.metronome.play')}
            stopLabel=${t('tools.metronome.stop')}
            tapLabel=${t('tools.metronome.tap')}
            onTap=${tap}
            tapHint=${t('tools.metronome.tapHint')}
          />
          <${TempoPresets}
            className="tools-tempi"
            title=${t('tools.metronome.presets')}
            presets=${tempoPresets}
            current=${tempoName}
            onSelect=${(preset) => changeBpm(preset.bpm)}
          />
        </${Panel}>
      </${SplitLayout}>
    </${PageBody}>
  `
}

startPage('metronome', Metronome)
