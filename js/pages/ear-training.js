import { html, useCallback, useEffect, useMemo, useRef, useState } from '../view.js'
import { useSearchParams } from '../app/use-search-params.js'
import {
  AnswerButton,
  AnswerGrid,
  AnswerPart,
  AnswerParts,
  AnswerTimer,
  Box,
  Button,
  Checkbox,
  ListenButton,
  ModeTabs,
  PageBody,
  PageHeader,
  Panel,
  RoundHeader,
  RoundResult,
  SelectField,
  SplitLayout,
  TrainingAsk,
  TrainingFooter,
  TypeCheckGroup,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import { chordTypeById } from '../data/chords.js'
import { scaleDegrees, scaleTypeById } from '../data/scales.js'
import { roots } from '../data/theory.js'
import {
  DEFAULT_EAR_SETTINGS,
  EAR_CHORD_GROUPS,
  EAR_LEVEL_IDS,
  EAR_LEVELS,
  EAR_MODES,
  EAR_SCALE_GROUPS,
  NATURAL_PCS,
  NOTE_RANGES,
  compareEvents,
  isCorrect,
  makeRound,
  readEarSettings,
  writeEarSettings,
} from '../lib/ear-training.js'
import { noteNames } from '../lib/note-names.js'
import { playNotes, synthSupported, TIMBRES } from '../lib/synth.js'
import { LevelPicker, SegField, SessionSummary } from './parts/training-parts.js'

const MODE_ICONS = { note: 'music-note-simple', chord: 'stack', scale: 'steps' }
const PITCH_CLASSES = Array.from({ length: 12 }, (_, pc) => pc)
/** Tempo até a próxima rodada depois de um acerto (ms). */
const AUTO_NEXT = 1100

/* ---------- Sessão ---------- */

let roundId = 0

/**
 * Rodada nova com os ajustes de agora (as mudanças valem a partir da próxima rodada): nível,
 * timbre, tipos e forma de responder ficam guardados nela.
 */
function createRound(mode, settings, previous, index) {
  const valid = !('types' in settings) || settings.types.length >= 2
  const effective = valid ? settings : { ...settings, types: previous?.types ?? DEFAULT_EAR_SETTINGS[mode].types }
  return {
    ...makeRound[mode](effective, previous, index),
    id: ++roundId,
    index,
    level: settings.level,
    timbre: settings.timbre,
    types: effective.types,
    naturals: mode === 'note' && settings.notes === 'naturals',
    withRoot: mode === 'chord' && settings.answer === 'root',
  }
}

/**
 * phase: idle (ainda não ouviu: precisa de um toque para o navegador liberar o áudio) → listening
 * (tocando pela 1ª vez; já dá para responder) → answering (relógio correndo) → revealed → próxima
 * rodada ou finished.
 */
function newSession(mode, settings, best) {
  return {
    total: settings.rounds,
    results: [],
    hits: 0,
    streak: 0,
    sessionBest: 0,
    bestAtStart: best,
    round: createRound(mode, settings, null, 0),
    phase: 'idle',
    deadline: null,
    frozen: null,
    picked: null,
    outcome: null,
    previous: null,
  }
}

/* ---------- Nomes ---------- */

function useAnswerNames(mode) {
  const { t, language } = useI18n()
  return useMemo(() => {
    const names = noteNames(t, language)
    /** Nota por classe de altura: natural (“Ré”) ou alterada com a enarmonia (“Dó♯” / “Ré♭”). Índice em NATURAL_PCS = letra. */
    const pcNote = (pc) => {
      const letter = NATURAL_PCS.indexOf(pc)
      if (letter >= 0) return { name: names.note({ letter, alter: 0 }) }
      const below = NATURAL_PCS.indexOf(pc - 1)
      return { name: names.note({ letter: below, alter: 1 }), alt: names.note({ letter: below + 1, alter: -1 }), accidental: true }
    }
    const noteText = (pc) => {
      const n = pcNote(pc)
      return n.alt ? `${n.name}/${n.alt}` : n.name
    }
    const chordType = (type) => t(`tools.chords.types.${type}`)
    const chordSymbol = (root, type) => names.note(roots[root]) + chordTypeById[type].suffix
    const scaleType = (type) => t(`tools.scales.types.${type}`)
    const scaleName = (root, type) => {
      const note = scaleTypeById[type].lower ? names.minorNote(roots[root]) : names.note(roots[root])
      return t(`tools.scales.names.${type}`, { note })
    }

    /** Resposta certa por extenso (resultado da rodada): “Sétima (Lá7)”, “Menor natural (Lá menor natural)”. */
    const full = (round) => {
      if (mode === 'note') return noteText(round.answer)
      const { type, root } = round.answer
      if (mode === 'chord') return t('tools.ear.withName', { type: chordType(type), name: chordSymbol(root, type) })
      return t('tools.ear.withName', { type: scaleType(type), name: scaleName(root, type) })
    }
    /** O que foi marcado: só o tipo, ou o acorde inteiro quando a fundamental também é resposta. */
    const picked = (round, value) => {
      if (mode === 'note') return noteText(value)
      if (mode === 'chord') return round.withRoot ? chordSymbol(value.root, value.type) : chordType(value.type)
      return scaleType(value.type)
    }
    /** Resposta curta (rodapé “Rodada 6: Fá♯.”). */
    const short = (round) => {
      if (mode === 'note') return noteText(round.answer)
      if (mode === 'chord') return round.withRoot ? chordSymbol(round.answer.root, round.answer.type) : chordType(round.answer.type)
      return scaleType(round.answer.type)
    }
    return { pcNote, chordType, scaleType, full, picked, short }
  }, [t, language, mode])
}

/* ---------- Ajustes (coluna lateral) ---------- */

function LevelBox({ mode, settings, onLevel, onRounds }) {
  const { t } = useI18n()
  const levels = EAR_LEVEL_IDS.map((id) => ({
    value: id,
    label: t(`tools.ear.levels.${id}`),
    caption: t(`tools.ear.levelCaptions.${id}`),
    level: EAR_LEVELS[id].level,
  }))
  return html`<${Box} roomy title=${t('tools.ear.level')} titleId=${`ea-lvl-${mode}`}>
    <p class="body-sm muted">${t('tools.ear.levelLead')}</p>
    <${LevelPicker} label=${t('tools.ear.level')} levels=${levels} level=${settings.level} onLevelChange=${onLevel} rounds=${settings.rounds} onRoundsChange=${onRounds} />
  </${Box}>`
}

function TimbreField({ value, onChange }) {
  const { t } = useI18n()
  return html`<${SelectField}
    label=${t('tools.ear.timbre')}
    options=${TIMBRES.map((id) => ({ value: id, label: t(`tools.ear.timbres.${id}`) }))}
    value=${value}
    onChange=${(e) => onChange(e.target.value)}
  />`
}

function NoteOptions({ settings, onChange }) {
  const { t } = useI18n()
  return html`<${Box} roomy title=${t('tools.ear.options')} titleId="ea-opt-note">
    <${SegField}
      legend=${t('tools.ear.notes')}
      options=${['naturals', 'all'].map((v) => ({ value: v, label: t(`tools.ear.notesOptions.${v}`) }))}
      value=${settings.notes}
      onChange=${(notes) => onChange({ notes })}
    />
    <${SelectField}
      label=${t('tools.ear.range')}
      options=${Object.keys(NOTE_RANGES).map((v) => ({ value: v, label: t(`tools.ear.ranges.${v}`) }))}
      value=${settings.range}
      onChange=${(e) => onChange({ range: e.target.value })}
    />
    <${TimbreField} value=${settings.timbre} onChange=${(timbre) => onChange({ timbre })} />
    <${Checkbox} compact checked=${settings.reference} onChange=${(e) => onChange({ reference: e.target.checked })}>
      ${t('tools.ear.reference')}
    </${Checkbox}>
    <p class="caption muted">${t('tools.ear.changesNote')}</p>
  </${Box}>`
}

function TypesBox({ mode, settings, onChange }) {
  const { t } = useI18n()
  const groups =
    mode === 'chord'
      ? EAR_CHORD_GROUPS.map((g) => ({
          label: t(`tools.ear.chordGroups.${g.id}`),
          items: g.types.map((id) => ({ value: id, label: t(`tools.chords.types.${id}`), meta: chordTypeById[id].formula.join(' ') })),
        }))
      : EAR_SCALE_GROUPS.map((g) => ({
          label: t(`tools.scales.groups.${g.id}`),
          items: g.types.map((id) => ({ value: id, label: t(`tools.scales.types.${id}`), meta: scaleDegrees(id).join(' ') })),
        }))
  const tooFew = settings.types.length < 2
  return html`<${Box} roomy title=${t(mode === 'chord' ? 'tools.ear.chordTypes' : 'tools.ear.scaleTypes')} titleId=${`ea-opt-${mode}`}>
    <${TypeCheckGroup} groups=${groups} value=${settings.types} onChange=${(types) => onChange({ types })} allLabel=${t('tools.ear.all')} />
    <p class=${tooFew ? 'caption' : 'caption muted'} role=${tooFew ? 'alert' : undefined}>
      ${t('tools.ear.minTypes')}
    </p>
  </${Box}>`
}

function ChordOptions({ settings, onChange }) {
  const { t } = useI18n()
  return html`<${Box} roomy title=${t('tools.ear.options')} titleId="ea-opt-chord2">
    <${SegField}
      legend=${t('tools.ear.voicing')}
      options=${['together', 'arpeggio', 'alternate'].map((v) => ({ value: v, label: t(`tools.ear.voicings.${v}`) }))}
      value=${settings.voicing}
      onChange=${(voicing) => onChange({ voicing })}
    />
    <${SegField}
      legend=${t('tools.ear.answerMode')}
      options=${['type', 'root'].map((v) => ({ value: v, label: t(`tools.ear.answerModes.${v}`) }))}
      value=${settings.answer}
      onChange=${(answer) => onChange({ answer })}
    />
    <${TimbreField} value=${settings.timbre} onChange=${(timbre) => onChange({ timbre })} />
    <p class="caption muted">${t('tools.ear.changesNote')}</p>
  </${Box}>`
}

function ScaleOptions({ settings, onChange }) {
  const { t } = useI18n()
  return html`<${Box} roomy title=${t('tools.ear.options')} titleId="ea-opt-scale2">
    <${SegField}
      legend=${t('tools.ear.direction')}
      options=${['up', 'down', 'both'].map((v) => ({ value: v, label: t(`tools.ear.directions.${v}`) }))}
      value=${settings.direction}
      onChange=${(direction) => onChange({ direction })}
    />
    <${TimbreField} value=${settings.timbre} onChange=${(timbre) => onChange({ timbre })} />
    <${Checkbox} compact checked=${settings.tonic} onChange=${(e) => onChange({ tonic: e.target.checked })}>
      ${t('tools.ear.tonic')}
    </${Checkbox}>
    <p class="caption muted">${t('tools.ear.changesNote')}</p>
  </${Box}>`
}

/* ---------- Respostas ---------- */

/** Estado de um botão depois da resposta: a certa invertida, a marcada errada riscada. */
const stateOf = (revealed, isRight, isPicked) => (!revealed ? undefined : isRight ? 'right' : isPicked ? 'wrong' : undefined)

function NoteGrid({ label, round, revealed, picked, disabled, isRight, onPick, names }) {
  return html`<${AnswerGrid} columns="note" label=${label}>
    ${PITCH_CLASSES.map((pc) => {
      const n = names.pcNote(pc)
      const off = round.naturals && !NATURAL_PCS.includes(pc)
      return html`<${AnswerButton}
        key=${pc}
        name=${n.name}
        alt=${n.alt}
        accidental=${n.accidental}
        state=${stateOf(revealed, isRight(pc), picked === pc)}
        pressed=${picked === pc}
        disabled=${disabled || off}
        onClick=${() => onPick(pc)}
      />`
    })}
  </${AnswerGrid}>`
}

function TypeGrid({ label, mode, round, revealed, picked, disabled, isRight, onPick, names }) {
  return html`<${AnswerGrid} columns="wide" label=${label}>
    ${round.types.map((type) => {
      const meta = mode === 'chord' ? chordTypeById[type].formula.join(' ') : scaleDegrees(type).join(' ')
      const name = mode === 'chord' ? names.chordType(type) : names.scaleType(type)
      return html`<${AnswerButton}
        key=${type}
        wide
        name=${name}
        alt=${meta}
        state=${stateOf(revealed, isRight(type), picked === type)}
        pressed=${picked === type}
        disabled=${disabled}
        onClick=${() => onPick(type)}
      />`
    })}
  </${AnswerGrid}>`
}

/** Grade(s) de resposta do modo. No acorde com fundamental, duas partes: nota e tipo (responde quando as duas estão marcadas). */
function Answers({ mode, session, enabled, onAnswer, names }) {
  const { t } = useI18n()
  const { round, phase, picked } = session
  const revealed = phase === 'revealed'
  const [draft, setDraft] = useState({ root: null, type: null })
  const disabled = !enabled || revealed
  const label = t('tools.ear.answers')

  if (mode === 'note') {
    return html`<${NoteGrid} label=${label} round=${round} revealed=${revealed} picked=${picked} disabled=${disabled} isRight=${(pc) => pc === round.answer} onPick=${onAnswer} names=${names} />`
  }

  if (mode === 'chord' && round.withRoot) {
    const shown = revealed ? picked ?? {} : draft
    const choose = (patch) => {
      const next = { ...draft, ...patch }
      setDraft(next)
      if (next.root != null && next.type != null) onAnswer(next)
    }
    return html`<${AnswerParts}>
      <${AnswerPart} label=${t('tools.ear.parts.root')}>
        <${NoteGrid}
          label=${t('tools.ear.parts.root')}
          round=${round}
          revealed=${revealed}
          picked=${shown.root}
          disabled=${disabled}
          isRight=${(pc) => pc === round.answer.root}
          onPick=${(root) => choose({ root })}
          names=${names}
        />
      </${AnswerPart}>
      <${AnswerPart} label=${t('tools.ear.parts.type')}>
        <${TypeGrid}
          label=${t('tools.ear.parts.type')}
          mode=${mode}
          round=${round}
          revealed=${revealed}
          picked=${shown.type}
          disabled=${disabled}
          isRight=${(type) => type === round.answer.type}
          onPick=${(type) => choose({ type })}
          names=${names}
        />
      </${AnswerPart}>
    </${AnswerParts}>`
  }

  return html`<${TypeGrid}
    label=${label}
    mode=${mode}
    round=${round}
    revealed=${revealed}
    picked=${picked?.type}
    disabled=${disabled}
    isRight=${(type) => type === round.answer.type}
    onPick=${(type) => onAnswer({ type })}
    names=${names}
  />`
}

/* ---------- Treino ---------- */

const isTyping = (el) => el && (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName) || el.isContentEditable)

/**
 * Um modo do treino (nota, acorde ou escala): ajustes na coluna lateral e o painel com a rodada.
 * Montado de novo a cada troca de modo (key), o que começa uma sessão nova.
 */
function Trainer({ mode, settings, best, onSettings, onBest }) {
  const { t, language } = useI18n()
  const names = useAnswerNames(mode)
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

  const [now, setNow] = useState(0)
  const stopRef = useRef(null)
  const autoRef = useRef(null)

  const stopSound = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
  }, [])

  useEffect(
    () => () => {
      stopRef.current?.()
      clearTimeout(autoRef.current)
    },
    [],
  )

  /** Começa o relógio de resposta (depois que o som da 1ª audição acaba). */
  const startClock = useCallback(
    (id) => {
      const s = sessionRef.current
      if (s.phase !== 'listening' || s.round.id !== id) return
      const seconds = EAR_LEVELS[s.round.level].seconds
      const t0 = performance.now()
      setNow(t0)
      commit({ ...s, phase: 'answering', deadline: seconds ? t0 + seconds * 1000 : null })
    },
    [commit],
  )

  /** Toca o som da rodada. Na 1ª vez, o relógio começa quando ele acaba. */
  const listen = useCallback(() => {
    if (!canPlay) return
    const s = sessionRef.current
    if (s.phase === 'finished') return
    const { id, notes, timbre } = s.round
    stopSound()
    stopRef.current = playNotes(notes, {
      timbre,
      onEnd: () => {
        stopRef.current = null
        startClock(id)
      },
    })
    if (s.phase === 'idle') commit({ ...s, phase: 'listening' })
  }, [canPlay, commit, startClock, stopSound])

  const hearBoth = useCallback(() => {
    const s = sessionRef.current
    if (s.phase !== 'revealed' || s.picked == null) return
    stopSound()
    stopRef.current = playNotes(compareEvents(s.round, s.picked), { timbre: s.round.timbre, onEnd: () => (stopRef.current = null) })
  }, [stopSound])

  /** Vai para a rodada seguinte (tocando sozinha) ou encerra a sessão depois da última. */
  const next = useCallback(() => {
    clearTimeout(autoRef.current)
    const s = sessionRef.current
    if (s.phase !== 'revealed') return
    const previous = { n: s.round.index + 1, round: s.round, outcome: s.outcome }
    if (s.results.length >= s.total) {
      commit({ ...s, phase: 'finished', previous })
      return
    }
    const round = createRound(mode, settingsRef.current, s.round, s.results.length)
    commit({ ...s, round, phase: 'idle', deadline: null, frozen: null, picked: null, outcome: null, previous })
    listen()
  }, [commit, listen, mode])

  /** Fecha a rodada: certa, errada, sem tempo ou pulada. */
  const close = useCallback(
    (picked, how) => {
      const s = sessionRef.current
      if (s.phase !== 'listening' && s.phase !== 'answering' && !(how === 'skipped' && s.phase === 'idle')) return
      const correct = how === 'answer' && isCorrect(s.round, picked, s.round.withRoot)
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
      if (correct || how === 'skipped') autoRef.current = setTimeout(next, how === 'skipped' ? 0 : AUTO_NEXT)
    },
    [commit, next, onBest],
  )

  const answer = useCallback((picked) => close(picked, 'answer'), [close])
  const skip = useCallback(() => {
    stopSound()
    close(null, 'skipped')
  }, [close, stopSound])

  const endSession = useCallback(() => {
    stopSound()
    clearTimeout(autoRef.current)
    const s = sessionRef.current
    const previous = s.phase === 'revealed' ? { n: s.round.index + 1, round: s.round, outcome: s.outcome } : s.previous
    commit({ ...s, phase: 'finished', previous })
  }, [commit, stopSound])

  const restart = useCallback(() => {
    clearTimeout(autoRef.current)
    stopSound()
    commit(newSession(mode, settingsRef.current, bestRef.current))
    listen()
  }, [commit, listen, mode, stopSound])

  // Relógio: atualiza a barra e encerra a rodada quando o tempo acaba.
  useEffect(() => {
    if (session.phase !== 'answering' || session.deadline == null) return
    const id = setInterval(() => {
      const t1 = performance.now()
      if (t1 >= sessionRef.current.deadline) {
        clearInterval(id)
        stopSound()
        close(null, 'timeout')
      } else setNow(t1)
    }, 50)
    return () => clearInterval(id)
  }, [session.phase, session.deadline, close, stopSound])

  // Teclado: Espaço ouve (de novo), Enter vai para a próxima rodada.
  const keysRef = useRef({})
  useEffect(() => {
    keysRef.current = { listen, next, restart }
  })
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return
      const phase = sessionRef.current.phase
      if (e.key === ' ') {
        e.preventDefault()
        if (phase === 'finished') return
        const { replay } = EAR_LEVELS[sessionRef.current.round.level]
        if (phase === 'idle' || phase === 'revealed' || replay) keysRef.current.listen()
      } else if (e.key === 'Enter') {
        if (phase === 'revealed') keysRef.current.next()
        else if (phase === 'finished') keysRef.current.restart()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const update = (patch) => onSettings(patch)
  const changeRounds = (rounds) => {
    onSettings({ rounds })
    // Vale já nesta sessão se ainda couber; senão, a partir da próxima.
    const s = sessionRef.current
    if (s.phase !== 'finished' && rounds > s.results.length) commit({ ...s, total: rounds })
  }

  /* ----- Exibição ----- */

  const { round, phase } = session
  const level = EAR_LEVELS[round.level]
  const finished = phase === 'finished'
  const revealed = phase === 'revealed'
  const fmt = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const levelName = t(`tools.ear.levels.${round.level}`)
  const tag = level.seconds ? t('tools.ear.tag', { level: levelName, seconds: level.seconds }) : levelName
  const titleId = `ea-q-${mode}`

  let timer = null
  if (!finished) {
    if (!level.seconds) timer = html`<${AnswerTimer} label=${t('tools.ear.timer')} free freeText=${t('tools.ear.timerFree')} />`
    else {
      const left =
        phase === 'answering' ? Math.max(0, session.deadline - now) / 1000 : revealed ? (session.frozen ?? 0) / 1000 : level.seconds
      const value = fmt.format(left)
      timer = html`<${AnswerTimer}
        label=${t('tools.ear.timer')}
        value=${value}
        progress=${left / level.seconds}
        stopped=${revealed}
        ariaLabel=${t('tools.ear.timerAria', { value })}
      />`
    }
  }

  const replayAllowed = canPlay && (phase === 'idle' || revealed || level.replay)
  const hint = !canPlay
    ? t('tools.ear.noAudio')
    : phase === 'idle' && round.index === 0
      ? t('tools.ear.hintStart')
      : [t(`tools.ear.hints.${mode}`), !level.seconds ? t('tools.ear.hintFree') : !level.replay ? t('tools.ear.hintOnce') : null].filter(Boolean).join(' ')

  const previous = session.previous && {
    correct: session.previous.outcome === 'right',
    text: t(`tools.ear.previous.${session.previous.outcome}`, { n: session.previous.n, answer: names.short(session.previous.round) }),
  }

  const last = session.results.length >= session.total
  let result = null
  if (revealed && session.outcome !== 'skipped') {
    const right = session.outcome === 'right'
    const text =
      session.outcome === 'wrong'
        ? t('tools.ear.resultWrong', { answer: names.full(round), picked: names.picked(round, session.picked) })
        : t('tools.ear.resultRight', { answer: names.full(round) })
    result = html`<${RoundResult}
      correct=${right}
      title=${t(`tools.ear.result.${session.outcome}`)}
      actions=${html`
        ${session.outcome === 'wrong' && canPlay && html`<${Button} size="sm" icon="speaker-high" onClick=${hearBoth}>
          ${t('tools.ear.hearBoth')}
        </${Button}>`}
        <${Button} size="sm" variant="primary" iconEnd="arrow-right" onClick=${next}>
          ${t(last ? 'tools.ear.seeSummary' : 'tools.ear.next')}
        </${Button}>
      `}
    >
      ${text}
    </${RoundResult}>`
  }

  const aside = html`
    <${LevelBox} mode=${mode} settings=${settings} onLevel=${(lvl) => update({ level: lvl })} onRounds=${changeRounds} />
    ${mode === 'note' && html`<${NoteOptions} settings=${settings} onChange=${update} />`}
    ${mode !== 'note' && html`<${TypesBox} mode=${mode} settings=${settings} onChange=${update} />`}
    ${mode === 'chord' && html`<${ChordOptions} settings=${settings} onChange=${update} />`}
    ${mode === 'scale' && html`<${ScaleOptions} settings=${settings} onChange=${update} />`}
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
        <${TrainingAsk} title=${t(`tools.ear.questions.${mode}`)} titleId=${titleId}>
          <${ListenButton}
            onPlay=${listen}
            replayLabel=${t(phase === 'idle' && round.index === 0 ? 'tools.ear.listen' : 'tools.ear.replay')}
            hint=${hint}
            disabled=${!replayAllowed}
          />
          ${timer}
        </${TrainingAsk}>
        <${Answers} key=${round.id} mode=${mode} session=${session} enabled=${phase === 'listening' || phase === 'answering'} onAnswer=${answer} names=${names} />
        ${result}
        ${!result && html`<${TrainingFooter}
          previous=${previous}
          skipLabel=${t('tools.ear.skip')}
          onSkip=${phase === 'revealed' ? undefined : skip}
          endLabel=${t('tools.ear.end')}
          onEnd=${endSession}
        />`}
      `}
      <${SessionSummary} total=${session.total} results=${session.results} stats=${stats} done=${finished} />
    </${Panel}>
  </${SplitLayout}>`
}

/** Treino de ouvido: nota, acorde e escala, com 4 níveis de tempo. Modo na URL (?mode=chord). */
function Ear() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const mode = EAR_MODES.includes(params.get('mode')) ? params.get('mode') : 'note'
  const [saved, setSaved] = useState(readEarSettings)

  useEffect(() => writeEarSettings(saved), [saved])

  const onSettings = useCallback((patch) => setSaved((s) => ({ ...s, [mode]: { ...s[mode], ...patch } })), [mode])
  const onBest = useCallback((streak) => setSaved((s) => (streak > s.best[mode] ? { ...s, best: { ...s.best, [mode]: streak } } : s)), [mode])

  const modes = EAR_MODES.map((value) => ({ value, label: t(`tools.ear.modes.${value}`), icon: MODE_ICONS[value] }))

  return html`
    <${PageHeader}
      title=${t('tools.ear.title')}
      lead=${t('tools.ear.lead')}
      crumbs=${[{ label: t('tools.title'), href: paths.tools }, { label: t('tools.ear.title') }]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody} className="ear">
      <${ModeTabs} options=${modes} value=${mode} onChange=${(m) => setParams({ mode: m }, { replace: true })} label=${t('tools.ear.modesLabel')} />
      <${Trainer} key=${mode} mode=${mode} settings=${saved[mode]} best=${saved.best[mode]} onSettings=${onSettings} onBest=${onBest} />
    </${PageBody}>
  `
}

startPage('ear', Ear)
