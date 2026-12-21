import { html, useCallback, useEffect, useMemo, useRef, useState } from '../view.js'
import {
  AnswerTimer,
  Box,
  Button,
  Checkbox,
  ChoiceList,
  FretboardPrompt,
  FretboardTrainer,
  PageBody,
  PageHeader,
  Panel,
  RoundHeader,
  RoundResult,
  SplitLayout,
  Staff,
  TrainingAsk,
  TrainingFooter,
  TrainingHint,
  TrainingMessages,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import {
  FRETBOARD_FRETS,
  FRETBOARD_LEVEL_IDS,
  FRETBOARD_LEVELS,
  FRETBOARD_RANGES,
  STRING_NOTES,
  STRING_NUMBERS,
  isFretboardCorrect,
  makeFretboardRound,
  positionPc,
  readFretboardSettings,
  spellPc,
  writeFretboardSettings,
} from '../lib/fretboard-training.js'
import { noteNames } from '../lib/note-names.js'
import { LevelPicker, SegField, SessionSummary } from './parts/training-parts.js'

/** Tempo até a próxima rodada depois de um acerto (ms). */
const AUTO_NEXT = 1100

/* ---------- Sessão ---------- */

let roundId = 0

/** Rodada nova com os ajustes de agora (as mudanças valem a partir da próxima rodada). */
function createRound(settings, previous, index) {
  return {
    ...makeFretboardRound(settings, previous),
    id: ++roundId,
    index,
    level: settings.level,
    range: Number(settings.range),
    strings: settings.strings,
    sayString: settings.sayString,
    showNames: settings.showNames,
    showStaff: settings.showStaff,
  }
}

/** Relógio da rodada, a partir de agora (null sem limite de tempo). */
const deadlineOf = (round) => {
  const seconds = FRETBOARD_LEVELS[round.level].seconds
  return seconds ? performance.now() + seconds * 1000 : null
}

/** phase: answering (relógio correndo) → revealed → próxima rodada ou finished. */
function newSession(settings, best) {
  const round = createRound(settings, null, 0)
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

/* ---------- Nomes ---------- */

function useFretboardNames() {
  const { t, language } = useI18n()
  return useMemo(() => {
    const names = noteNames(t, language)
    const stringName = (s) => t(`tools.fretboard.strings.${s}`)
    /** “4ª corda, casa 5” / “4ª corda solta”. */
    const position = ({ string, fret }) =>
      fret === 0 ? t('tools.fretboard.open', { string: stringName(string) }) : t('tools.fretboard.position', { string: stringName(string), fret })
    /** Nome da nota de uma casa: a da rodada com a mesma soletração; as outras, no mesmo acidente. */
    const cellNote = (round) => (string, fret) => {
      const pc = positionPc({ string, fret })
      return names.note(pc === round.pc ? round.note : spellPc(pc, round.note.alter < 0))
    }
    return { note: names.note, stringName, position, cellNote }
  }, [t, language])
}

/* ---------- Ajustes (coluna lateral) ---------- */

function Settings({ settings, onChange, onRounds }) {
  const { t } = useI18n()
  const levels = FRETBOARD_LEVEL_IDS.map((id) => ({
    value: id,
    label: t(`tools.ear.levels.${id}`),
    caption: t(`tools.fretboard.levelCaptions.${id}`),
    level: FRETBOARD_LEVELS[id].level,
  }))
  const ranges = FRETBOARD_RANGES.map((value) => ({
    value,
    label: t(`tools.fretboard.ranges.${value}.label`),
    caption: t(`tools.fretboard.ranges.${value}.caption`),
  }))
  const toggleString = (n, on) => {
    const strings = on ? STRING_NUMBERS.filter((s) => s === n || settings.strings.includes(s)) : settings.strings.filter((s) => s !== n)
    if (strings.length) onChange({ strings })
  }
  const onlyOne = settings.strings.length === 1

  return html`
    <${Box} roomy title=${t('tools.ear.level')} titleId="fb-lvl">
      <p class="body-sm muted">${t('tools.fretboard.levelLead')}</p>
      <${LevelPicker}
        label=${t('tools.ear.level')}
        levels=${levels}
        level=${settings.level}
        onLevelChange=${(level) => onChange({ level })}
        rounds=${settings.rounds}
        onRoundsChange=${onRounds}
      />
    </${Box}>
    <${Box} roomy title=${t('tools.fretboard.range')} titleId="fb-rng">
      <p class="body-sm muted">${t('tools.fretboard.rangeLead')}</p>
      <${ChoiceList} label=${t('tools.fretboard.range')} options=${ranges} value=${settings.range} onChange=${(range) => onChange({ range })} />
    </${Box}>
    <${Box} roomy title=${t('tools.ear.options')} titleId="fb-opt">
      <${SegField}
        legend=${t('tools.ear.notes')}
        options=${['naturals', 'all'].map((v) => ({ value: v, label: t(`tools.ear.notesOptions.${v}`) }))}
        value=${settings.notes}
        onChange=${(notes) => onChange({ notes })}
      />
      <fieldset class="ea-group">
        <legend class="label">${t('tools.fretboard.stringsLegend')}</legend>
        <div class="fbp-strings">
          ${STRING_NUMBERS.map((n) => {
            const on = settings.strings.includes(n)
            return html`<${Checkbox} key=${n} compact checked=${on} disabled=${on && onlyOne} onChange=${(e) => toggleString(n, e.target.checked)}>
              ${t(`tools.fretboard.strings.${n}`)}
            </${Checkbox}>`
          })}
        </div>
      </fieldset>
      <div class="ea-group">
        <${Checkbox} compact checked=${settings.sayString} onChange=${(e) => onChange({ sayString: e.target.checked })}>
          ${t('tools.fretboard.sayString')}
        </${Checkbox}>
        <${Checkbox} compact checked=${settings.showNames} onChange=${(e) => onChange({ showNames: e.target.checked })}>
          ${t('tools.fretboard.showNames')}
        </${Checkbox}>
        <${Checkbox} compact checked=${settings.showStaff} onChange=${(e) => onChange({ showStaff: e.target.checked })}>
          ${t('tools.fretboard.showStaff')}
        </${Checkbox}>
      </div>
      <p class="caption muted">${t('tools.ear.changesNote')}</p>
    </${Box}>
  `
}

/* ---------- Treino ---------- */

const isTyping = (el) => el && (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName) || el.isContentEditable)

function Trainer({ settings, best, onSettings, onBest }) {
  const { t, language } = useI18n()
  const names = useFretboardNames()

  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  })
  const bestRef = useRef(best)
  useEffect(() => {
    bestRef.current = best
  })

  const [session, setSession] = useState(() => newSession(settings, best))
  const sessionRef = useRef(session)
  const commit = useCallback((next) => {
    sessionRef.current = next
    setSession(next)
    return next
  }, [])

  const [now, setNow] = useState(() => performance.now())
  const autoRef = useRef(null)
  useEffect(() => () => clearTimeout(autoRef.current), [])

  /** Vai para a rodada seguinte ou encerra a sessão depois da última. */
  const next = useCallback(() => {
    clearTimeout(autoRef.current)
    const s = sessionRef.current
    if (s.phase !== 'revealed') return
    const previous = { n: s.round.index + 1, round: s.round, picked: s.picked, outcome: s.outcome }
    if (s.results.length >= s.total) {
      commit({ ...s, phase: 'finished', previous })
      return
    }
    const round = createRound(settingsRef.current, s.round, s.results.length)
    setNow(performance.now())
    commit({ ...s, round, phase: 'answering', deadline: deadlineOf(round), frozen: null, picked: null, outcome: null, previous })
  }, [commit])

  /** Fecha a rodada: certa, errada, sem tempo ou pulada. */
  const close = useCallback(
    (picked, how) => {
      const s = sessionRef.current
      if (s.phase !== 'answering') return
      const correct = how === 'answer' && isFretboardCorrect(s.round, picked)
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
  const skip = useCallback(() => close(null, 'skipped'), [close])

  const endSession = useCallback(() => {
    clearTimeout(autoRef.current)
    const s = sessionRef.current
    const previous = s.phase === 'revealed' ? { n: s.round.index + 1, round: s.round, picked: s.picked, outcome: s.outcome } : s.previous
    commit({ ...s, phase: 'finished', previous })
  }, [commit])

  const restart = useCallback(() => {
    clearTimeout(autoRef.current)
    setNow(performance.now())
    commit(newSession(settingsRef.current, bestRef.current))
  }, [commit])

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
  const level = FRETBOARD_LEVELS[round.level]
  const finished = phase === 'finished'
  const revealed = phase === 'revealed'
  const fmt = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const levelName = t(`tools.ear.levels.${round.level}`)
  const tag = level.seconds ? t('tools.ear.tag', { level: levelName, seconds: level.seconds }) : levelName
  const noteName = names.note(round.note)

  let timer = null
  if (!finished) {
    if (!level.seconds) timer = html`<${AnswerTimer} label=${t('tools.ear.timer')} free freeText=${t('tools.ear.timerFree')} />`
    else {
      const left = phase === 'answering' ? Math.max(0, session.deadline - now) / 1000 : (session.frozen ?? 0) / 1000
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

  /** Resposta curta da rodada: “Dó · 2ª corda, casa 1” (a casa marcada, se acertou; a certa, se só há uma). */
  const shortAnswer = ({ round: r, picked, outcome }) => {
    const pos = outcome === 'right' ? picked : r.answers.length === 1 ? r.answers[0] : null
    const note = names.note(r.note)
    return pos ? t('tools.fretboard.answer', { note, position: names.position(pos) }) : note
  }
  const previous = session.previous && {
    correct: session.previous.outcome === 'right',
    text: t(`tools.ear.previous.${session.previous.outcome}`, { n: session.previous.n, answer: shortAnswer(session.previous) }),
  }

  const last = session.results.length >= session.total
  let message = null
  if (!finished && !revealed) {
    message = html`<${TrainingHint}>${t(round.showStaff && !round.sayString ? 'tools.fretboard.hintStaff' : 'tools.fretboard.hint')}</${TrainingHint}>`
  } else if (revealed && session.outcome !== 'skipped') {
    const right = session.outcome === 'right'
    const text = right
      ? t('tools.fretboard.resultRight', { note: noteName, position: names.position(session.picked) })
      : round.answers.length === 1
        ? t('tools.fretboard.resultWrong', { note: noteName, position: names.position(round.answers[0]) })
        : t('tools.fretboard.resultWrongMany', { note: noteName, count: round.answers.length })
    message = html`<${RoundResult}
      correct=${right}
      title=${session.outcome === 'timeout' ? t('tools.ear.result.timeout') : t(`tools.fretboard.result.${session.outcome}`)}
      actions=${html`<${Button} size="sm" variant="primary" iconEnd="arrow-right" onClick=${next}>
        ${t(last ? 'tools.ear.seeSummary' : 'tools.ear.next')}
      </${Button}>`}
    >
      ${text}
    </${RoundResult}>`
  }

  const stats = { hits: session.hits, of: session.results.length, streak: session.streak, best: Math.max(best, session.sessionBest) }

  return html`<${SplitLayout}
    sticky
    asideLabel=${t('tools.ear.settingsLabel')}
    aside=${html`<${Settings} settings=${settings} onChange=${onSettings} onRounds=${changeRounds} />`}
  >
    <${Panel}
      tight
      aria-labelledby="fb-q"
      top=${html`<${RoundHeader}
        text=${finished ? t('tools.ear.played', { n: session.results.length, total: session.total }) : t('tools.ear.round', { n: round.index + 1, total: session.total })}
        tag=${tag}
      />`}
    >
      ${finished ? html`<${TrainingAsk} title=${t('tools.ear.finished.title')} titleId="fb-q">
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
        <${FretboardPrompt}
          label=${t('tools.fretboard.find')}
          note=${noteName}
          where=${round.sayString ? t('tools.fretboard.onString', { string: names.stringName(round.target.string) }) : t('tools.fretboard.anyString')}
          noteId="fb-q"
          staffCaption=${round.showStaff ? t('tools.fretboard.onStaff') : undefined}
          staff=${
            round.showStaff ? html`<${Staff}
              fit
              viewBox="0 -6 150 132"
              firstX=${100}
              width=${148}
              barline="none"
              events=${[{ pitch: round.pitch }]}
              label=${t('tools.fretboard.staffAria', { note: noteName })}
            />` : undefined
          }
        />
        <${FretboardTrainer}
          key=${round.id}
          strings=${STRING_NOTES.map(names.note)}
          frets=${FRETBOARD_FRETS}
          maxFret=${round.range}
          activeStrings=${round.strings}
          noteName=${names.cellNote(round)}
          cellLabel=${(string, fret) => names.position({ string, fret })}
          picked=${session.picked}
          onPick=${phase === 'answering' ? answer : undefined}
          revealed=${revealed}
          answer=${revealed ? round.answers : undefined}
          targetString=${round.sayString ? round.target.string : undefined}
          showNames=${round.showNames}
          label=${t('tools.fretboard.board')}
        />
        <${TrainingMessages}>${message}</${TrainingMessages}>
        <${TrainingFooter}
          previous=${previous}
          skipLabel=${revealed ? undefined : t('tools.ear.skip')}
          onSkip=${skip}
          endLabel=${t('tools.ear.end')}
          onEnd=${endSession}
        />
      `}
      <${SessionSummary} total=${session.total} results=${session.results} stats=${stats} done=${finished} />
    </${Panel}>
  </${SplitLayout}>`
}

/** Mapa do braço: aparece uma nota e você marca onde ela fica no braço. */
function Fretboard() {
  const { t } = useI18n()
  const [saved, setSaved] = useState(readFretboardSettings)

  useEffect(() => writeFretboardSettings(saved), [saved])

  const onSettings = useCallback((patch) => setSaved((s) => ({ ...s, ...patch })), [])
  const onBest = useCallback((streak) => setSaved((s) => (streak > s.best ? { ...s, best: streak } : s)), [])

  return html`
    <${PageHeader}
      title=${t('tools.fretboard.title')}
      lead=${t('tools.fretboard.lead')}
      crumbs=${[{ label: t('tools.title'), href: paths.tools }, { label: t('tools.fretboard.title') }]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody}>
      <${Trainer} settings=${saved} best=${saved.best} onSettings=${onSettings} onBest=${onBest} />
    </${PageBody}>
  `
}

startPage('fretboard', Fretboard)
