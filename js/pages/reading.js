import { html, useCallback, useEffect, useMemo, useRef, useState } from '../view.js'
import { useSearchParams } from '../app/use-search-params.js'
import {
  AccidentalPicker,
  AnswerButton,
  AnswerGrid,
  AnswerPart,
  AnswerParts,
  AnswerTimer,
  Box,
  Button,
  Checkbox,
  GlyphAnswer,
  ModeTabs,
  PageBody,
  PageHeader,
  Panel,
  ReadingQuestion,
  RoundHeader,
  RoundResult,
  SelectField,
  SplitLayout,
  TrainingAsk,
  TrainingFooter,
  TrainingHint,
  TrainingMessages,
  TypeCheckGroup,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import { chordSymbol, chordTypeById } from '../data/chords.js'
import { scaleDegrees, scaleTypeById } from '../data/scales.js'
import { spellPc } from '../lib/fretboard-training.js'
import { noteNames } from '../lib/note-names.js'
import {
  CHORD_GROUPS,
  FIGURES,
  gradeTaps,
  isReadingCorrect,
  makeReadingRound,
  METER_IDS,
  METERS,
  MIN_SELECTED,
  NOTE_RANGES,
  NOTE_SIGN_OPTIONS,
  READING_LEVEL_IDS,
  READING_LEVELS,
  READING_MODES,
  readReadingSettings,
  RHYTHM_EXERCISES,
  RHYTHM_FIGURE_OPTIONS,
  roundSound,
  SCALE_GROUPS,
  SIGN_GROUP_IDS,
  writeReadingSettings,
} from '../lib/reading-training.js'
import { SIGN_GLYPHS, SMUFL } from '../lib/smufl.js'
import { audioTime, playNotes, scheduleClick, scheduleNote, stopNodes, synthSupported } from '../lib/synth.js'
import { ChordStaff, NoteStaff, RhythmStaff, ScaleStaff, SignStaff } from './parts/reading-staves.js'
import { LevelPicker, SegField, SessionSummary } from './parts/training-parts.js'
import { usePitchDetector } from '../app/use-pitch-detector.js'

const MODE_ICONS = { note: 'music-note-simple', chord: 'stack', scale: 'steps', rhythm: 'metronome', sign: 'sparkle' }
const LETTERS = [0, 1, 2, 3, 4, 5, 6]
const ACC_ALTER = { flat: -1, natural: 0, sharp: 1 }
/** Tempo até a próxima rodada depois de um acerto (ms). */
const AUTO_NEXT = 1100

/* ---------- Sessão ---------- */

let roundId = 0

/** Rodada nova com os ajustes de agora (as mudanças valem a partir da próxima rodada). */
function createRound(mode, settings, previous, index) {
  return {
    ...makeReadingRound[mode](settings, previous),
    id: ++roundId,
    index,
    level: settings.level,
    answerWith: mode === 'note' ? settings.answerWith : 'buttons',
    withRoot: mode === 'chord' && settings.answer === 'full',
    types: settings.types,
  }
}

const isTap = (round) => round.mode === 'rhythm' && round.exercise === 'tap'

/** Relógio da rodada, a partir de agora (null sem limite de tempo e no “Bater o ritmo”). */
const deadlineOf = (round) => {
  const seconds = READING_LEVELS[round.level].seconds
  return seconds && !isTap(round) ? performance.now() + seconds * 1000 : null
}

/** phase: answering (relógio correndo) → revealed → próxima rodada ou finished. */
function newSession(mode, settings, best) {
  const round = createRound(mode, settings, null, 0)
  return {
    total: settings.rounds,
    results: [],
    hits: 0,
    streak: 0,
    sessionBest: 0,
    bestAtStart: best,
    round,
    phase: 'answering',
    deadline: deadlineOf(round),
    frozen: null,
    picked: null,
    outcome: null,
    previous: null,
  }
}

/** Andamento do “Bater o ritmo”: no 6/8 o tempo contado é a colcheia, no dobro da velocidade. */
const beatSeconds = (round) => 60 / (READING_LEVELS[round.level].bpm * (METERS[round.meter].unit === 2 ? 2 : 1))

/** Toca o compasso de ritmo: um compasso de contagem e as figuras (Lá que soa) com o clique do tempo. */
function playRhythm(round) {
  const beat = beatSeconds(round)
  const { count, unit } = METERS[round.meter]
  const t0 = audioTime() + 0.1
  const nodes = []
  for (let i = 0; i < count * 2; i++) nodes.push(...scheduleClick(t0 + i * beat, i % count === 0))
  const start = t0 + count * beat
  for (const e of round.events) {
    if (FIGURES[e.id].rest) continue
    nodes.push(...scheduleNote(57, start + (e.at / unit) * beat, Math.max(0.15, (e.units / unit) * beat * 0.9)))
  }
  return () => stopNodes(nodes)
}

/* ---------- Nomes ---------- */

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' }

function useReadingNames() {
  const { t, language } = useI18n()
  return useMemo(() => {
    const names = noteNames(t, language)
    const sign = (id) => t(`tools.reading.signs.${id}.name`)
    const signDesc = (id) => t(`tools.reading.signs.${id}.desc`)
    const chordName = ({ root, type }) => t(`tools.chords.names.${type}`, { note: chordTypeById[type].lower ? names.minorNote(root) : names.note(root) })
    const chordType = (type) => t(`tools.chords.types.${type}`)
    const scaleName = ({ root, type }) => t(`tools.scales.names.${type}`, { note: scaleTypeById[type].lower ? names.minorNote(root) : names.note(root) })
    const figure = (id) => t(`tools.reading.figures.${id}`)

    /** “1½ tempo”, “2 tempos”, “¾ de tempo”, “⅓ de tempo”. */
    const beats = (value) => {
      const whole = Math.floor(value + 1e-9)
      const rest = value - whole
      const frac = Math.abs(rest - 1 / 3) < 1e-6 ? '⅓' : Math.abs(rest - 2 / 3) < 1e-6 ? '⅔' : (FRACTIONS[rest] ?? '')
      const count = `${whole || ''}${frac}` || '0'
      if (value < 1) return t('tools.reading.beats.fraction', { count })
      return t(value < 2 ? 'tools.reading.beats.one' : 'tools.reading.beats.other', { count })
    }

    /** Resposta certa curta (rodapé, “Era …”). */
    const answer = (round) => {
      switch (round.mode) {
        case 'note': {
          const note = names.note(round)
          return round.ask ? `${note} · ${sign(round.ask.answer)}` : note
        }
        case 'chord':
          return round.withRoot ? `${chordName(round)} (${chordSymbol(round.root, round.type)})` : t('tools.ear.withName', { type: chordType(round.type), name: chordSymbol(round.root, round.type) })
        case 'scale':
          return scaleName(round)
        case 'rhythm':
          return round.exercise === 'count' ? `${beats(round.beats)} (${figure(round.answer)})` : round.answer ? `${figure(round.answer)} (${beats(round.beats)})` : ''
        default:
          return sign(round.sign)
      }
    }

    /** O que foi marcado. */
    const picked = (round, value) => {
      switch (round.mode) {
        case 'note': {
          const note = value.midi != null ? names.note(spellPc(value.midi % 12, round.alter < 0)) : names.note(value)
          return round.ask && value.sign ? `${note} · ${sign(value.sign)}` : note
        }
        case 'chord':
          return round.withRoot ? chordName(value) : chordType(value.type)
        case 'scale':
          return scaleName(value)
        case 'rhythm':
          return round.exercise === 'count' ? beats(value.beats) : figure(value.id)
        default:
          return sign(value.sign)
      }
    }

    /** Explicação depois da resposta. */
    const explain = (round) => {
      switch (round.mode) {
        case 'note':
          return round.fromKey ? t('tools.reading.fromKey') : ''
        case 'chord':
          return t('tools.reading.chordNotes', { notes: round.notes.map(names.note).join(', ') })
        case 'scale':
          return t(`tools.scales.notes.${round.type}`)
        case 'sign':
          return signDesc(round.sign)
        default:
          return ''
      }
    }

    return { ...names, sign, signDesc, chordName, chordType, scaleName, figure, beats, answer, picked, explain }
  }, [t, language])
}

/* ---------- Ajustes (coluna lateral) ---------- */

function LevelBox({ mode, settings, onLevel, onRounds }) {
  const { t } = useI18n()
  const tap = mode === 'rhythm' && settings.exercise === 'tap'
  const levels = READING_LEVEL_IDS.map((id) => {
    const lvl = READING_LEVELS[id]
    let caption = t(`tools.reading.levelCaptions.${id}`)
    if (tap) caption = t('tools.reading.levelCaptionTap', { bpm: lvl.bpm })
    else if (mode === 'note' && lvl.signs) caption = t(`tools.reading.levelCaptionsSigns.${id}`)
    return { value: id, label: t(`tools.ear.levels.${id}`), caption, level: lvl.level }
  })
  return html`<${Box} roomy title=${t('tools.ear.level')} titleId=${`rd-lvl-${mode}`}>
    <p class="body-sm muted">${t(tap ? 'tools.reading.levelLeadTap' : 'tools.ear.levelLead')}</p>
    <${LevelPicker} label=${t('tools.ear.level')} levels=${levels} level=${settings.level} onLevelChange=${onLevel} rounds=${settings.rounds} onRoundsChange=${onRounds} />
  </${Box}>`
}

/** Lista marcável que nunca fica com menos de MIN_SELECTED itens. */
function useListChange(key, onChange) {
  return (list) => {
    if (list.length >= MIN_SELECTED[key]) onChange({ [key]: list })
  }
}

function NoteOptions({ settings, onChange }) {
  const { t } = useI18n()
  const toggle = (id, on) => onChange({ signs: NOTE_SIGN_OPTIONS.filter((s) => (s === id ? on : settings.signs.includes(s))) })
  return html`
    <${Box} roomy title=${t('tools.ear.options')} titleId="rd-opt-note">
      <${SelectField}
        label=${t('tools.ear.range')}
        options=${Object.keys(NOTE_RANGES).map((v) => ({ value: v, label: t(`tools.reading.ranges.${v}`) }))}
        value=${settings.range}
        onChange=${(e) => onChange({ range: e.target.value })}
      />
      <${SegField}
        legend=${t('tools.reading.answerWith')}
        options=${['buttons', 'guitar'].map((v) => ({ value: v, label: t(`tools.reading.answerWithOptions.${v}`) }))}
        value=${settings.answerWith}
        onChange=${(answerWith) => onChange({ answerWith })}
      />
      <p class="caption muted">${t('tools.ear.changesNote')}</p>
    </${Box}>
    <${Box} roomy title=${t('tools.reading.noteSigns')} titleId="rd-opt-note2">
      <div class="ea-group">
        ${NOTE_SIGN_OPTIONS.map((id) => html`<${Checkbox} key=${id} compact checked=${settings.signs.includes(id)} onChange=${(e) => toggle(id, e.target.checked)}>
          ${t(`tools.reading.noteSignOptions.${id}`)}
        </${Checkbox}>`)}
      </div>
      <p class="caption muted">${t('tools.reading.noteSignsNote')}</p>
    </${Box}>
  `
}

function TypesBox({ mode, settings, onChange }) {
  const { t } = useI18n()
  const groups =
    mode === 'chord'
      ? CHORD_GROUPS.map((g) => ({
          label: t(`tools.ear.chordGroups.${g.id}`),
          items: g.types.map((id) => ({ value: id, label: t(`tools.chords.types.${id}`), meta: chordTypeById[id].formula.join(' ') })),
        }))
      : SCALE_GROUPS.map((g) => ({
          label: t(`tools.scales.groups.${g.id}`),
          items: g.types.map((id) => ({ value: id, label: t(`tools.scales.types.${id}`), meta: scaleDegrees(id).join(' ') })),
        }))
  const change = useListChange('types', onChange)
  return html`<${Box} roomy title=${t(mode === 'chord' ? 'tools.ear.chordTypes' : 'tools.ear.scaleTypes')} titleId=${`rd-opt-${mode}`}>
    <${TypeCheckGroup} groups=${groups} value=${settings.types} onChange=${change} allLabel=${t('tools.ear.all')} />
    <p class="caption muted">${t('tools.ear.minTypes')}</p>
  </${Box}>`
}

function ChordOptions({ settings, onChange }) {
  const { t } = useI18n()
  return html`<${Box} roomy title=${t('tools.ear.options')} titleId="rd-opt-chord2">
    <${SegField}
      legend=${t('tools.reading.position')}
      options=${['root', 'inversions'].map((v) => ({ value: v, label: t(`tools.reading.positions.${v}`) }))}
      value=${settings.position}
      onChange=${(position) => onChange({ position })}
    />
    <${SegField}
      legend=${t('tools.ear.answerMode')}
      options=${['full', 'type'].map((v) => ({ value: v, label: t(`tools.reading.chordAnswers.${v}`) }))}
      value=${settings.answer}
      onChange=${(answer) => onChange({ answer })}
    />
    <p class="caption muted">${t('tools.ear.changesNote')}</p>
  </${Box}>`
}

function ScaleOptions({ settings, onChange }) {
  const { t } = useI18n()
  return html`<${Box} roomy title=${t('tools.ear.options')} titleId="rd-opt-scale2">
    <${SegField}
      legend=${t('tools.ear.direction')}
      options=${['up', 'down', 'both'].map((v) => ({ value: v, label: t(`tools.ear.directions.${v}`) }))}
      value=${settings.direction}
      onChange=${(direction) => onChange({ direction })}
    />
    <${Checkbox} compact checked=${settings.keySignature} onChange=${(e) => onChange({ keySignature: e.target.checked })}>
      ${t('tools.reading.keySignature')}
    </${Checkbox}>
    <p class="caption muted">${t('tools.ear.changesNote')}</p>
  </${Box}>`
}

function RhythmOptions({ settings, onChange }) {
  const { t } = useI18n()
  const meters = useListChange('meters', onChange)
  const figures = useListChange('figures', onChange)
  return html`<${Box} roomy title=${t('tools.ear.options')} titleId="rd-opt-rhythm">
    <${SegField}
      legend=${t('tools.reading.exercise')}
      options=${RHYTHM_EXERCISES.map((v) => ({ value: v, label: t(`tools.reading.exercises.${v}`) }))}
      value=${settings.exercise}
      onChange=${(exercise) => onChange({ exercise })}
    />
    <${TypeCheckGroup} groups=${[{ label: t('tools.reading.meters'), layout: 'grid', items: METER_IDS.map((v) => ({ value: v, label: v })) }]} value=${settings.meters} onChange=${meters} />
    <${TypeCheckGroup}
      groups=${[{ label: t('tools.reading.figuresLabel'), items: RHYTHM_FIGURE_OPTIONS.map((v) => ({ value: v, label: t(`tools.reading.figureOptions.${v}`) })) }]}
      value=${settings.figures}
      onChange=${figures}
    />
    <p class="caption muted">${t('tools.reading.minOne')}</p>
  </${Box}>`
}

function SignOptions({ settings, onChange }) {
  const { t } = useI18n()
  const change = useListChange('groups', onChange)
  const groups = [
    {
      layout: 'meta',
      items: SIGN_GROUP_IDS.map((id) => ({ value: id, label: t(`tools.reading.signGroups.${id}.label`), meta: t(`tools.reading.signGroups.${id}.meta`) })),
    },
  ]
  return html`<${Box} roomy title=${t('tools.reading.signTypes')} titleId="rd-opt-sign">
    <${TypeCheckGroup} groups=${groups} value=${settings.groups} onChange=${change} allLabel=${t('tools.ear.all')} />
    <p class="caption muted">${t('tools.reading.minOne')}</p>
  </${Box}>`
}

/* ---------- Respostas ---------- */

/** Estado de um botão depois da resposta: a certa invertida, a marcada errada riscada. */
const stateOf = (revealed, isRight, isPicked) => (!revealed ? undefined : isRight ? 'right' : isPicked ? 'wrong' : undefined)

const FIGURE_GLYPHS = {
  whole: SMUFL.metNoteWhole,
  half: SMUFL.metNoteHalfUp,
  quarter: SMUFL.metNoteQuarterUp,
  eighth: SMUFL.metNote8thUp,
  sixteenth: SMUFL.metNote16thUp,
}
const REST_GLYPHS = { whole: '', half: '', quarter: '', eighth: '', sixteenth: '' }
const figureGlyph = (id) => {
  const f = FIGURES[id]
  return (f.rest ? REST_GLYPHS[f.base] : FIGURE_GLYPHS[f.base]) + (f.dotted ? SMUFL.augmentationDot : '')
}

/**
 * Microfone para responder tocando: uma altura firme por 0,25 s (a certa) ou 0,7 s (outra) vale
 * como resposta. Fica montado entre as rodadas, para não pedir o microfone de novo a cada uma.
 */
function MicNote({ roundId, target, active, onNote, names }) {
  const { t } = useI18n()
  const { status, frequency, start } = usePitchDetector()
  const freqRef = useRef(frequency)
  const onNoteRef = useRef(onNote)
  useEffect(() => {
    freqRef.current = frequency
    onNoteRef.current = onNote
  })

  useEffect(() => {
    if (!active) return
    let candidate = null
    let since = 0
    const id = setInterval(() => {
      const f = freqRef.current
      if (!f) {
        candidate = null
        return
      }
      const midi = Math.round(69 + 12 * Math.log2(f / 440))
      const now = performance.now()
      if (midi !== candidate) {
        candidate = midi
        since = now
        return
      }
      if (now - since >= (midi === target ? 250 : 700)) {
        clearInterval(id)
        onNoteRef.current(midi)
      }
    }, 40)
    return () => clearInterval(id)
  }, [active, roundId, target])

  const heard = frequency ? Math.round(69 + 12 * Math.log2(frequency / 440)) : null
  const text =
    status === 'listening'
      ? heard != null
        ? t('tools.reading.mic.heard', { note: names.note(spellPc(((heard % 12) + 12) % 12)) })
        : t('tools.reading.mic.listening')
      : t(`tools.reading.mic.${status}`)
  return html`<div class="rd-mic">
    <${TrainingHint} icon="microphone">${text}</${TrainingHint}>
    ${(status === 'denied' || status === 'error' || status === 'paused') && html`<${Button} size="sm" icon="microphone" onClick=${start}>
      ${t('tools.reading.mic.retry')}
    </${Button}>`}
  </div>`
}

/** Nota (+ acidente) e, do Avançado em diante, o sinal. Responde quando as partes estão marcadas. */
function NoteAnswers({ round, phase, picked, onAnswer, names }) {
  const { t } = useI18n()
  const revealed = phase === 'revealed'
  const enabled = phase === 'answering'
  const [state, setState] = useState({ id: null })
  const draft = state.id === round.id ? state : { id: round.id, letter: null, accidental: null, sign: null, midi: null }
  const shown = revealed && picked ? { ...draft, ...picked } : draft

  const update = (patch) => {
    const next = { ...draft, ...patch }
    setState(next)
    const noteReady = next.letter != null || next.midi != null
    if (noteReady && (!round.ask || next.sign)) {
      onAnswer(next.midi != null ? { midi: next.midi, sign: next.sign } : { letter: next.letter, alter: ACC_ALTER[next.accidental] ?? 0, sign: next.sign })
    }
  }

  const guitar = round.answerWith === 'guitar'
  const notePart = guitar ? html`<${MicNote} roundId=${round.id} target=${round.midi} active=${enabled && draft.midi == null} onNote=${(midi) => update({ midi })} names=${names} />` : html`
    <${AnswerGrid} columns=${7} label=${t('tools.reading.noteLabel')}>
      ${LETTERS.map((letter) => html`<${AnswerButton}
        key=${letter}
        name=${names.note({ letter, alter: 0 })}
        state=${stateOf(revealed, letter === round.letter, shown.letter === letter)}
        pressed=${shown.letter === letter}
        disabled=${!enabled}
        onClick=${() => update({ letter })}
      />`)}
    </${AnswerGrid}>
    <${AccidentalPicker}
      value=${draft.accidental}
      onChange=${(accidental) => setState({ ...draft, accidental })}
      label=${t('tools.reading.accidental')}
      names=${{ flat: t('tools.reading.accidentals.flat'), natural: t('tools.reading.accidentals.natural'), sharp: t('tools.reading.accidentals.sharp') }}
      disabled=${!enabled}
    />
  `

  if (!round.ask) return notePart
  const { kind, answer, options } = round.ask
  return html`<${AnswerParts}>
    <${AnswerPart} label=${t('tools.reading.parts.note')}>${notePart}</${AnswerPart}>
    <${AnswerPart} label=${t(`tools.reading.parts.${kind}`)}>
      <${AnswerGrid} columns=${kind === 'dynamics' ? 4 : 2} label=${t(`tools.reading.noteSignOptions.${kind}`)}>
        ${options.map((id) => html`<${GlyphAnswer}
          key=${id}
          kind=${kind === 'dynamics' ? 'dynamic' : 'figure'}
          glyph=${SIGN_GLYPHS[id]}
          name=${names.sign(id)}
          state=${stateOf(revealed, id === answer, shown.sign === id)}
          pressed=${shown.sign === id}
          disabled=${!enabled}
          onClick=${() => update({ sign: id })}
        />`)}
      </${AnswerGrid}>
    </${AnswerPart}>
  </${AnswerParts}>`
}

function ChordAnswers({ round, phase, picked, onAnswer, names }) {
  const { t } = useI18n()
  const revealed = phase === 'revealed'
  const disabled = phase !== 'answering'
  if (round.withRoot) {
    return html`<${AnswerGrid} columns=${2} label=${t('tools.ear.answers')}>
      ${round.options.map((o) => {
        const isPicked = picked != null && picked.type === o.type && picked.root === o.root
        return html`<${AnswerButton}
          key=${`${o.root.value}-${o.type}`}
          wide
          name=${names.chordName(o)}
          alt=${chordSymbol(o.root, o.type)}
          state=${stateOf(revealed, isReadingCorrect(round, o), isPicked)}
          pressed=${isPicked}
          disabled=${disabled}
          onClick=${() => onAnswer(o)}
        />`
      })}
    </${AnswerGrid}>`
  }
  return html`<${AnswerGrid} columns="wide" label=${t('tools.ear.answers')}>
    ${round.types.map((type) => html`<${AnswerButton}
      key=${type}
      wide
      name=${names.chordType(type)}
      alt=${chordTypeById[type].formula.join(' ')}
      state=${stateOf(revealed, type === round.type, picked?.type === type)}
      pressed=${picked?.type === type}
      disabled=${disabled}
      onClick=${() => onAnswer({ type })}
    />`)}
  </${AnswerGrid}>`
}

function ScaleAnswers({ round, phase, picked, onAnswer, names }) {
  const { t } = useI18n()
  const revealed = phase === 'revealed'
  return html`<${AnswerGrid} columns=${2} label=${t('tools.ear.answers')}>
    ${round.options.map((o) => {
      const isPicked = picked != null && picked.type === o.type && picked.root === o.root
      return html`<${AnswerButton}
        key=${`${o.root.value}-${o.type}`}
        wide
        name=${names.scaleName(o)}
        alt=${scaleDegrees(o.type).join(' ')}
        state=${stateOf(revealed, isReadingCorrect(round, o), isPicked)}
        pressed=${isPicked}
        disabled=${phase !== 'answering'}
        onClick=${() => onAnswer(o)}
      />`
    })}
  </${AnswerGrid}>`
}

/**
 * “Bater o ritmo”: um compasso de contagem e depois o compasso escrito, com o clique do tempo;
 * cada toque (botão ou Espaço) é uma batida. Termina sozinho no fim do compasso.
 */
function TapPad({ round, onDone }) {
  const { t } = useI18n()
  const [ui, setUi] = useState({ phase: 'ready', beat: 0, taps: 0 })
  const runRef = useRef(null)
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  })

  const cleanup = useCallback(() => {
    const r = runRef.current
    if (!r) return
    clearInterval(r.timer)
    stopNodes(r.nodes)
    runRef.current = null
  }, [])
  useEffect(() => cleanup, [cleanup])

  const start = () => {
    if (runRef.current || !synthSupported()) return
    const beat = beatSeconds(round)
    const { count } = METERS[round.meter]
    const t0 = audioTime() + 0.15
    const nodes = []
    for (let i = 0; i < count * 2; i++) nodes.push(...scheduleClick(t0 + i * beat, i % count === 0))
    const measure = t0 + count * beat
    const r = { nodes, taps: [], measure, beat }
    runRef.current = r
    r.timer = setInterval(() => {
      const now = audioTime()
      const n = Math.floor((now - t0) / beat)
      if (now >= measure + count * beat + 0.35) {
        const taps = r.taps
        cleanup()
        setUi((u) => ({ ...u, phase: 'done' }))
        onDoneRef.current(taps)
        return
      }
      setUi((u) => ({ ...u, phase: n < count ? 'count' : 'play', beat: n < count ? Math.max(1, n + 1) : n - count + 1 }))
    }, 30)
    setUi({ phase: 'count', beat: 1, taps: 0 })
  }

  const tap = useCallback(() => {
    const r = runRef.current
    if (!r) return
    r.taps.push((audioTime() - r.measure) / r.beat)
    setUi((u) => ({ ...u, taps: u.taps + 1 }))
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== ' ' || e.repeat || !runRef.current) return
      e.preventDefault()
      tap()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tap])

  if (!synthSupported()) return html`<${TrainingHint} icon="speaker-high">${t('tools.ear.noAudio')}</${TrainingHint}>`
  const running = ui.phase === 'count' || ui.phase === 'play'
  return html`<div class="rd-tap">
    <p class="body-sm muted rd-tap__hint">${t('tools.reading.tap.hint')}</p>
    <div class="rd-tap__row">
      ${ui.phase === 'ready' ? html`<${Button} variant="primary" icon="play" onClick=${start}>
        ${t('tools.reading.tap.start')}
      </${Button}>` : html`<button type="button" class="rd-tap__pad" onPointerDown=${(e) => (e.preventDefault(), tap())} disabled=${!running}>
        ${t('tools.reading.tap.tap')}
      </button>`}
      ${running && html`<p class="rd-tap__count" aria-live="off">
        <span class="label muted">${t(ui.phase === 'count' ? 'tools.reading.tap.counting' : 'tools.reading.tap.playing')}</span>
        <span class="rd-tap__beat cl-num">${ui.beat}</span>
      </p>`}
    </div>
  </div>`
}

function RhythmAnswers({ round, phase, picked, onAnswer, names }) {
  const { t } = useI18n()
  const revealed = phase === 'revealed'
  const disabled = phase !== 'answering'
  if (round.exercise === 'tap') {
    return phase === 'answering' ? html`<${TapPad} key=${round.id} round=${round} onDone=${(taps) => onAnswer({ taps })} />` : null
  }
  if (round.exercise === 'count') {
    return html`<${AnswerGrid} columns=${2} label=${t('tools.ear.answers')}>
      ${round.beatOptions.map((b) => html`<${AnswerButton}
        key=${b}
        wide
        name=${names.beats(b)}
        state=${stateOf(revealed, b === round.beats, picked?.beats === b)}
        pressed=${picked?.beats === b}
        disabled=${disabled}
        onClick=${() => onAnswer({ beats: b })}
      />`)}
    </${AnswerGrid}>`
  }
  return html`<${AnswerGrid} columns=${2} label=${t('tools.ear.answers')}>
    ${round.options.map((id) => html`<${GlyphAnswer}
      key=${id}
      kind="figure"
      glyph=${figureGlyph(id)}
      name=${names.figure(id)}
      alt=${names.beats(FIGURES[id].units / METERS[round.meter].unit)}
      state=${stateOf(revealed, id === round.answer, picked?.id === id)}
      pressed=${picked?.id === id}
      disabled=${disabled}
      onClick=${() => onAnswer({ id })}
    />`)}
  </${AnswerGrid}>`
}

function SignAnswers({ round, phase, picked, onAnswer, names }) {
  const { t } = useI18n()
  const revealed = phase === 'revealed'
  return html`<${AnswerGrid} columns=${2} label=${t('tools.ear.answers')}>
    ${round.options.map((id) => html`<${AnswerButton}
      key=${id}
      wide
      name=${names.sign(id)}
      alt=${names.signDesc(id)}
      state=${stateOf(revealed, id === round.sign, picked?.sign === id)}
      pressed=${picked?.sign === id}
      disabled=${phase !== 'answering'}
      onClick=${() => onAnswer({ sign: id })}
    />`)}
  </${AnswerGrid}>`
}

const ANSWERS = { note: NoteAnswers, chord: ChordAnswers, scale: ScaleAnswers, rhythm: RhythmAnswers, sign: SignAnswers }

function QuestionStaff({ round, label }) {
  switch (round.mode) {
    case 'note':
      return html`<${NoteStaff} round=${round} label=${label} />`
    case 'chord':
      return html`<${ChordStaff} round=${round} label=${label} />`
    case 'scale':
      return html`<${ScaleStaff} round=${round} label=${label} />`
    case 'rhythm':
      return html`<${RhythmStaff} round=${round} label=${label} />`
    default:
      return html`<${SignStaff} round=${round} label=${label} />`
  }
}

/* ---------- Treino ---------- */

const isTyping = (el) => el && (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName) || el.isContentEditable)

/**
 * Um modo do treino: ajustes na coluna lateral e o painel com a rodada.
 * Montado de novo a cada troca de modo (key), o que começa uma sessão nova.
 */
function Trainer({ mode, settings, best, onSettings, onBest }) {
  const { t, language } = useI18n()
  const names = useReadingNames()
  const canPlay = synthSupported()

  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  })
  const bestRef = useRef(best)
  useEffect(() => {
    bestRef.current = best
  })

  const [session, setSession] = useState(() => newSession(mode, settings, best))
  const sessionRef = useRef(session)
  const commit = useCallback((next) => {
    sessionRef.current = next
    setSession(next)
    return next
  }, [])

  const [now, setNow] = useState(() => performance.now())
  const autoRef = useRef(null)
  const stopRef = useRef(null)
  const stopSound = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
  }, [])
  useEffect(
    () => () => {
      clearTimeout(autoRef.current)
      stopRef.current?.()
    },
    [],
  )

  /** Vai para a rodada seguinte ou encerra a sessão depois da última. */
  const next = useCallback(() => {
    clearTimeout(autoRef.current)
    stopSound()
    const s = sessionRef.current
    if (s.phase !== 'revealed') return
    const previous = { n: s.round.index + 1, round: s.round, picked: s.picked, outcome: s.outcome }
    if (s.results.length >= s.total) {
      commit({ ...s, phase: 'finished', previous })
      return
    }
    const round = createRound(mode, settingsRef.current, s.round, s.results.length)
    setNow(performance.now())
    commit({ ...s, round, phase: 'answering', deadline: deadlineOf(round), frozen: null, picked: null, outcome: null, previous })
  }, [commit, mode, stopSound])

  /** Fecha a rodada: certa, errada, sem tempo ou pulada. */
  const close = useCallback(
    (picked, how) => {
      const s = sessionRef.current
      if (s.phase !== 'answering') return
      const correct = how === 'answer' && isReadingCorrect(s.round, picked, { withRoot: s.round.withRoot })
      const outcome = correct ? 'right' : how === 'answer' ? 'wrong' : how
      const streak = correct ? s.streak + 1 : 0
      const frozen = s.deadline != null ? Math.max(0, s.deadline - performance.now()) : null
      commit({
        ...s,
        phase: 'revealed',
        picked: how === 'answer' ? picked : null,
        outcome,
        frozen,
        results: [...s.results, correct ? 'ok' : 'bad'],
        hits: s.hits + (correct ? 1 : 0),
        streak,
        sessionBest: Math.max(s.sessionBest, streak),
      })
      if (streak > bestRef.current) onBest(streak)
      if ((correct && !isTap(s.round)) || how === 'skipped') autoRef.current = setTimeout(next, how === 'skipped' ? 0 : AUTO_NEXT)
    },
    [commit, next, onBest],
  )

  const answer = useCallback((picked) => close(picked, 'answer'), [close])
  const skip = useCallback(() => close(null, 'skipped'), [close])

  const endSession = useCallback(() => {
    clearTimeout(autoRef.current)
    stopSound()
    const s = sessionRef.current
    const previous = s.phase === 'revealed' ? { n: s.round.index + 1, round: s.round, picked: s.picked, outcome: s.outcome } : s.previous
    commit({ ...s, phase: 'finished', previous })
  }, [commit, stopSound])

  const restart = useCallback(() => {
    clearTimeout(autoRef.current)
    stopSound()
    setNow(performance.now())
    commit(newSession(mode, settingsRef.current, bestRef.current))
  }, [commit, mode, stopSound])

  /** Ouve a resposta (acorde, escala, nota) ou o compasso de ritmo. */
  const hear = useCallback(() => {
    const { round } = sessionRef.current
    stopSound()
    if (round.mode === 'rhythm') stopRef.current = playRhythm(round)
    else stopRef.current = playNotes(roundSound(round), { onEnd: () => (stopRef.current = null) })
  }, [stopSound])

  // Relógio: atualiza a barra e encerra a rodada quando o tempo acaba.
  useEffect(() => {
    if (session.phase !== 'answering' || session.deadline == null) return
    const id = setInterval(() => {
      const t1 = performance.now()
      if (t1 >= sessionRef.current.deadline) {
        clearInterval(id)
        close(null, 'timeout')
      } else setNow(t1)
    }, 50)
    return () => clearInterval(id)
  }, [session.phase, session.deadline, close])

  // Teclado: Enter vai para a próxima rodada (ou começa uma sessão nova).
  const keysRef = useRef({})
  useEffect(() => {
    keysRef.current = { next, restart }
  })
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Enter' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return
      const phase = sessionRef.current.phase
      if (phase === 'revealed') keysRef.current.next()
      else if (phase === 'finished') keysRef.current.restart()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const changeRounds = (rounds) => {
    onSettings({ rounds })
    // Vale já nesta sessão se ainda couber; senão, a partir da próxima.
    const s = sessionRef.current
    if (s.phase !== 'finished' && rounds > s.results.length) commit({ ...s, total: rounds })
  }

  /* ----- Exibição ----- */

  const { round, phase } = session
  const level = READING_LEVELS[round.level]
  const finished = phase === 'finished'
  const revealed = phase === 'revealed'
  const tap = isTap(round)
  const fmt = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const levelName = t(`tools.ear.levels.${round.level}`)
  const tag = tap ? t('tools.reading.tagTap', { level: levelName, bpm: level.bpm }) : level.seconds ? t('tools.ear.tag', { level: levelName, seconds: level.seconds }) : levelName
  const titleId = `rd-q-${mode}`
  const question = mode === 'rhythm' ? t(`tools.reading.questions.rhythm.${round.exercise}`) : t(`tools.reading.questions.${mode}`)

  let timer = null
  if (!finished && !tap) {
    if (!level.seconds) timer = html`<${AnswerTimer} label=${t('tools.ear.timer')} free freeText=${t('tools.ear.timerFree')} />`
    else {
      const left = phase === 'answering' ? Math.max(0, session.deadline - now) / 1000 : (session.frozen ?? 0) / 1000
      const value = fmt.format(left)
      timer = html`<${AnswerTimer} label=${t('tools.ear.timer')} value=${value} progress=${left / level.seconds} stopped=${revealed} ariaLabel=${t('tools.ear.timerAria', { value })} />`
    }
  }

  const previous = session.previous && {
    correct: session.previous.outcome === 'right',
    text: t(`tools.ear.previous.${session.previous.outcome}`, {
      n: session.previous.n,
      answer: isTap(session.previous.round)
        ? session.previous.picked
          ? t('tools.reading.tap.short', gradeTaps(session.previous.round, session.previous.picked.taps))
          : t('tools.reading.tap.shortSkipped')
        : names.answer(session.previous.round),
    }),
  }

  const last = session.results.length >= session.total
  let message = null
  if (!revealed && !finished && mode === 'note' && round.answerWith === 'buttons') {
    message = html`<${TrainingHint}>${t('tools.reading.hintNote')}</${TrainingHint}>`
  } else if (revealed && session.outcome !== 'skipped') {
    const right = session.outcome === 'right'
    let text
    if (tap) {
      const g = session.picked ? gradeTaps(round, session.picked.taps) : { hits: 0, total: round.onsets.length, extra: 0 }
      text = [t('tools.reading.tap.result', g), g.extra > 0 ? t(g.extra === 1 ? 'tools.reading.tap.extraOne' : 'tools.reading.tap.extra', { count: g.extra }) : ''].filter(Boolean).join(' ')
    } else {
      const base =
        session.outcome === 'wrong'
          ? t('tools.ear.resultWrong', { answer: names.answer(round), picked: names.picked(round, session.picked) })
          : t('tools.ear.resultRight', { answer: names.answer(round) })
      text = [base, names.explain(round)].filter(Boolean).join(' ')
    }
    const canHear = canPlay && mode !== 'sign'
    message = html`<${RoundResult}
      correct=${right}
      title=${t(`tools.ear.result.${session.outcome}`)}
      actions=${html`
        ${canHear && html`<${Button} size="sm" icon="speaker-high" onClick=${hear}>
          ${t(mode === 'rhythm' ? 'tools.reading.hearRhythm' : 'tools.reading.hear')}
        </${Button}>`}
        <${Button} size="sm" variant="primary" iconEnd="arrow-right" onClick=${next}>
          ${t(last ? 'tools.ear.seeSummary' : 'tools.ear.next')}
        </${Button}>
      `}
    >
      ${text}
    </${RoundResult}>`
  }

  const Answers = ANSWERS[mode]
  const aside = html`
    <${LevelBox} mode=${mode} settings=${settings} onLevel=${(lvl) => onSettings({ level: lvl })} onRounds=${changeRounds} />
    ${mode === 'note' && html`<${NoteOptions} settings=${settings} onChange=${onSettings} />`}
    ${(mode === 'chord' || mode === 'scale') && html`<${TypesBox} mode=${mode} settings=${settings} onChange=${onSettings} />`}
    ${mode === 'chord' && html`<${ChordOptions} settings=${settings} onChange=${onSettings} />`}
    ${mode === 'scale' && html`<${ScaleOptions} settings=${settings} onChange=${onSettings} />`}
    ${mode === 'rhythm' && html`<${RhythmOptions} settings=${settings} onChange=${onSettings} />`}
    ${mode === 'sign' && html`<${SignOptions} settings=${settings} onChange=${onSettings} />`}
  `

  const stats = { hits: session.hits, of: session.results.length, streak: session.streak, best: Math.max(best, session.sessionBest) }

  return html`<${SplitLayout} sticky asideLabel=${t('tools.ear.settingsLabel')} aside=${aside}>
    <${Panel}
      tight
      aria-labelledby=${titleId}
      top=${html`<${RoundHeader}
        text=${finished ? t('tools.ear.played', { n: session.results.length, total: session.total }) : t('tools.ear.round', { n: round.index + 1, total: session.total })}
        tag=${tag}
      />`}
    >
      ${finished ? html`<${TrainingAsk} title=${t('tools.ear.finished.title')} titleId=${titleId}>
        <div class="ea-done">
          <p class="body" role="status">
            ${session.results.length
              ? t('tools.ear.finished.text', { hits: session.hits, of: session.results.length, streak: session.sessionBest })
              : t('tools.ear.finished.empty')}
          </p>
          ${session.sessionBest > session.bestAtStart && html`<p class="body-sm muted">${t('tools.ear.finished.record', { best: session.sessionBest })}</p>`}
          <div>
            <${Button} variant="primary" icon="arrow-clockwise" onClick=${restart}>
              ${t('tools.ear.finished.again')}
            </${Button}>
          </div>
        </div>
      </${TrainingAsk}>` : html`
        ${timer}
        <${ReadingQuestion} caption=${t('tools.reading.caption')} question=${question} questionId=${titleId}>
          <${QuestionStaff} key=${round.id} round=${round} label=${question} />
        </${ReadingQuestion}>
        <${Answers} round=${round} phase=${phase} picked=${session.picked} onAnswer=${answer} names=${names} />
        <${TrainingMessages}>${message}</${TrainingMessages}>
        <${TrainingFooter} previous=${previous} skipLabel=${revealed ? undefined : t('tools.ear.skip')} onSkip=${skip} endLabel=${t('tools.ear.end')} onEnd=${endSession} />
      `}
      <${SessionSummary} total=${session.total} results=${session.results} stats=${stats} done=${finished} />
    </${Panel}>
  </${SplitLayout}>`
}

/** Treino de leitura: nota, acorde, escala, ritmo e sinais na pauta. Modo na URL (?mode=chord). */
function Reading() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const mode = READING_MODES.includes(params.get('mode')) ? params.get('mode') : 'note'
  const [saved, setSaved] = useState(readReadingSettings)

  useEffect(() => writeReadingSettings(saved), [saved])

  const onSettings = useCallback((patch) => setSaved((s) => ({ ...s, [mode]: { ...s[mode], ...patch } })), [mode])
  const onBest = useCallback((streak) => setSaved((s) => (streak > s.best[mode] ? { ...s, best: { ...s.best, [mode]: streak } } : s)), [mode])

  const modes = READING_MODES.map((value) => ({ value, label: t(`tools.reading.modes.${value}`), icon: MODE_ICONS[value] }))

  return html`
    <${PageHeader}
      title=${t('tools.reading.title')}
      lead=${t('tools.reading.lead')}
      crumbs=${[{ label: t('tools.title'), href: paths.tools }, { label: t('tools.reading.title') }]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody} className="rd-page">
      <${ModeTabs} scroll options=${modes} value=${mode} onChange=${(m) => setParams({ mode: m }, { replace: true })} label=${t('tools.reading.modesLabel')} />
      <${Trainer} key=${mode} mode=${mode} settings=${saved[mode]} best=${saved.best[mode]} onSettings=${onSettings} onBest=${onBest} />
    </${PageBody}>
  `
}

startPage('reading', Reading)
