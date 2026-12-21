import { html, useCallback, useEffect, useMemo, useRef, useState } from '../view.js'
import { useSearchParams } from '../app/use-search-params.js'
import {
  Box,
  ChordCard,
  ChordCardGrid,
  ChordSummary,
  MusicText,
  PageBody,
  PageHeader,
  Section,
  Staff,
  StaffBox,
  TagList,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import {
  chordKey,
  chordNotes,
  chordSymbol,
  chordTypeById,
  chordTypes,
  chordVoicings,
  relatedChords,
  shapeText,
  voicingPitches,
} from '../data/chords.js'
import { noteSlug, parseNoteSlug, pitchClass, roots } from '../data/theory.js'
import { toRoman } from '../lib/music.js'
import { noteNames } from '../lib/note-names.js'
import { playChord, synthSupported } from '../lib/synth.js'

const DEFAULT = { root: roots.find((r) => r.value === 'A'), type: 'minor' } // Lá menor

/** Acorde da URL (?root=f-sharp&type=minor-7), com enarmonia (Sol♭ → Fá♯); sem parâmetro válido, Lá menor. */
function readChord(params) {
  const note = parseNoteSlug(params.get('root'))
  const root = note ? roots.find((r) => pitchClass(r) === pitchClass(note)) : DEFAULT.root
  const type = chordTypeById[params.get('type')] ? params.get('type') : DEFAULT.type
  return { root, type }
}

/** Intl.ListFormat no inglês britânico, sem a vírgula antes do “and”. */
const listLocale = (language) => (language === 'en' ? 'en-GB' : language)

/** Dicionário de acordes: nota, tipo, digitações, pauta e relacionados. */
function Chords() {
  const { t, language } = useI18n()
  const [params, setParams] = useSearchParams()
  const { root, type } = readChord(params)
  const [showNames, setShowNames] = useState(true)
  const [playing, setPlaying] = useState(null) // índice da digitação que está soando
  const stopRef = useRef(null)

  const names = useMemo(() => noteNames(t, language), [t, language])
  const info = chordTypeById[type]
  const notes = chordNotes(root, type)
  const voicings = chordVoicings(root, type)
  const symbol = chordSymbol(root, type)
  const chordName = t(`tools.chords.names.${type}`, { note: info.lower ? names.minorNote(root) : names.note(root) })

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setPlaying(null)
  }, [])

  // Para o som ao trocar de acorde e ao sair da tela.
  useEffect(() => stop, [root, type, stop])

  const select = (r, ty) => setParams({ root: noteSlug(r), type: ty }, { replace: true })

  const listen = (index) => {
    const wasPlaying = playing === index
    stop()
    if (wasPlaying) return
    setPlaying(index)
    stopRef.current = playChord(voicings[index].midis.filter((m) => m != null), {
      onEnd: () => {
        stopRef.current = null
        setPlaying(null)
      },
    })
  }

  const fret = (v) => toRoman(v.fret)
  const title = (v) => t(`tools.chords.voicing.${v.kind}`, { fret: fret(v) })
  const intervals = new Intl.ListFormat(listLocale(language), { type: 'conjunction' }).format(info.intervals.map((k) => t(`tools.chords.intervals.${k}`)))
  const description = `${intervals.charAt(0).toUpperCase()}${intervals.slice(1)}.`

  const staffEvents = voicings.map((v, i) => {
    const pitches = voicingPitches(v, notes)
    return {
      pitches: pitches.map((p) => p.pitch),
      names: pitches.map((p) => names.note(notes[p.tone])),
      label: t(`tools.chords.staffLabels.${v.kind}`, { fret: fret(v) }),
      highlight: i === playing,
    }
  })

  const key = chordKey(root, type)
  const canPlay = synthSupported()

  return html`
    <${PageHeader}
      title=${t('tools.chords.title')}
      lead=${t('tools.chords.lead')}
      crumbs=${[
        { label: t('tools.title'), href: paths.tools },
        { label: t('tools.chords.title') },
      ]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody}>
      <${Box} className="tools-pick" aria-label=${t('tools.chords.pickLabel')}>
        <div class="cl-field tools-field">
          <span class="cl-field__label" id="cd-root-label">
            ${t('tools.chords.root')}
          </span>
          <div class="tools-roots" role="group" aria-labelledby="cd-root-label">
            ${roots.map((r) => html`<button key=${r.value} type="button" class="tools-root" aria-pressed=${r === root} onClick=${() => select(r, type)}>
              <${MusicText}>${names.note(r)}</${MusicText}>
            </button>`)}
          </div>
        </div>
        <div class="cl-field tools-field">
          <span class="cl-field__label" id="cd-type-label">
            ${t('tools.chords.type')}
          </span>
          <div class="tools-types" role="group" aria-labelledby="cd-type-label">
            ${chordTypes.map((ty) => html`<button key=${ty.id} type="button" class="tools-type" aria-pressed=${ty.id === type} onClick=${() => select(root, ty.id)}>
              <span>${t(`tools.chords.types.${ty.id}`)}</span>
              <span class="meta cl-num">
                <${MusicText}>${chordSymbol(root, ty.id)}</${MusicText}>
              </span>
            </button>`)}
          </div>
        </div>
      </${Box}>

      <${Section} aria-labelledby="cd-title">
        <${ChordSummary}
          symbol=${symbol}
          name=${html`<${MusicText}>${chordName}</${MusicText}>`}
          nameId="cd-title"
          facts=${[
            { term: t('tools.chords.notes'), value: notes.map(names.note).join(' · ') },
            { term: t('tools.chords.formula'), value: info.formula.join(' · ') },
          ]}
          description=${description}
        />
        <div class="tools-subhead">
          <h3 class="label">${t('tools.chords.shapes')}</h3>
          <span class="meta">
            ${voicings.length === 1 ? t('tools.chords.shapesCount.one') : t('tools.chords.shapesCount.other', { count: voicings.length })}
          </span>
        </div>
        <${ChordCardGrid}>
          ${voicings.map((v, i) => html`<${ChordCard}
            key=${v.frets.join(',')}
            title=${title(v)}
            level=${t(`tools.chords.levels.${v.level}`)}
            shape=${shapeText(v.frets)}
            listenLabel=${playing === i ? t('tools.chords.stop') : t('tools.chords.listen')}
            onListen=${() => listen(i)}
            listening=${playing === i}
            listenDisabled=${!canPlay}
            listenTitle=${canPlay ? undefined : t('tools.chords.noAudio')}
            diagram=${{
              frets: v.frets,
              fingers: v.fingers,
              barre: v.barre,
              position: v.position,
              notes: v.tones.map((tone) => (tone == null ? '' : names.note(notes[tone]))),
              intervals: v.tones.map((tone) => (tone == null ? '' : info.formula[tone])),
              label: `${symbol}, ${title(v)}`,
            }}
          />`)}
        </${ChordCardGrid}>
        <p class="caption tools-caption">${t('tools.chords.legend')}</p>
      </${Section}>

      <section class="rt-section" aria-labelledby="cd-staff">
        <${StaffBox}
          title=${html`<span id="cd-staff">${t('tools.chords.staff')}</span>`}
          titleAs="h2"
          showNamesLabel=${t('tools.chords.showNames')}
          showNames=${showNames}
          onShowNamesChange=${setShowNames}
          caption=${t('tools.chords.staffCaption')}
        >
          <${Staff} events=${staffEvents} label=${`${chordName}: ${t('tools.chords.staff')}`} showNames=${showNames} firstX=${120} spacing=${120} />
        </${StaffBox}>
      </section>

      <section class="rt-section" aria-labelledby="cd-related">
        <div class="rt-section__head">
          <h2 class="subheading" id="cd-related">
            ${t('tools.chords.related')}
          </h2>
          <a class="app-link" href=${paths.fifthsOf(noteSlug(key.tonic), key.mode)}>
            ${t('tools.chords.fifthsLink')}
          </a>
        </div>
        <${TagList}
          items=${relatedChords(root, type).map((c) => {
            const s = chordSymbol(c.root, c.type)
            return {
              key: s,
              label: html`<${MusicText}>${s}</${MusicText}>`,
              href: paths.chordsOf(noteSlug(c.root), c.type),
            }
          })}
        />
      </section>
    </${PageBody}>
  `
}

startPage('chords', Chords)
