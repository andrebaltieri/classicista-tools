import { html, useCallback, useEffect, useMemo, useRef, useState } from '../view.js'
import { useSearchParams } from '../app/use-search-params.js'
import {
  Box,
  Button,
  FretboardBox,
  MusicText,
  NoteSequence,
  PageBody,
  PageHeader,
  ScaleFretboard,
  SegmentedControl,
  Staff,
  StaffBox,
} from '../components/index.js'
import { paths } from '../app/paths.js'
import { startPage } from '../app/start-page.js'
import { useI18n } from '../app/use-i18n.js'
import {
  fretboardNotes,
  scaleDegrees,
  scaleGroups,
  scaleKey,
  scaleNotes,
  scalePlayback,
  scalePositions,
  scaleStaff,
  scaleSteps,
  scaleTypeById,
} from '../data/scales.js'
import { noteSlug, parseNoteSlug, pitchClass, roots } from '../data/theory.js'
import { toRoman } from '../lib/music.js'
import { noteNames } from '../lib/note-names.js'
import { playSequence, synthSupported } from '../lib/synth.js'

const DEFAULT = { root: roots.find((r) => r.value === 'G'), scale: 'major' } // Sol maior
const NOTE_INTERVAL = 0.38 // segundos entre as notas, como no ciclo de quintas
const DISPLAYS = ['both', 'degrees', 'notes']

/** Tônica e escala da URL (?root=f-sharp&scale=natural-minor), com enarmonia (Ré♭ → Dó♯); sem parâmetro válido, Sol maior. */
function readScale(params) {
  const note = parseNoteSlug(params.get('root'))
  const root = note ? roots.find((r) => pitchClass(r) === pitchClass(note)) : DEFAULT.root
  const scale = scaleTypeById[params.get('scale')] ? params.get('scale') : DEFAULT.scale
  return { root, scale }
}

/** Dicionário de escalas: notas, intervalos, braço, pauta e escala tocada. */
function Scales() {
  const { t, language } = useI18n()
  const [params, setParams] = useSearchParams()
  const { root, scale } = readScale(params)
  const [display, setDisplay] = useState('both')
  const [positionId, setPositionId] = useState('sixth') // 'all', ou a posição com a tônica na 6ª/5ª corda
  const [showNames, setShowNames] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const [box, setBox] = useState(null) // nota da sequência soando agora (0 = tônica … n = oitava), ou null
  const stopRef = useRef(null)

  const names = useMemo(() => noteNames(t, language), [t, language])
  const type = scaleTypeById[scale]
  const notes = scaleNotes(root, scale)
  const degrees = scaleDegrees(scale)
  const steps = scaleSteps(scale)
  const count = notes.length
  const tonicName = type.lower ? names.minorNote(root) : names.note(root)
  const scaleName = t(`tools.scales.names.${scale}`, { note: tonicName })
  const activeIndex = box == null ? null : box % count

  const stop = useCallback(() => {
    stopRef.current?.()
    stopRef.current = null
    setIsPlaying(false)
    setBox(null)
  }, [])

  // Para o som ao trocar de escala e ao sair da tela.
  useEffect(() => stop, [root, scale, stop])

  const select = (r, s) => setParams({ root: noteSlug(r), scale: s }, { replace: true })

  const play = () => {
    if (stopRef.current) return stop()
    const sequence = scalePlayback(root, scale)
    setIsPlaying(true)
    stopRef.current = playSequence(
      sequence.map((n) => n.midi),
      {
        interval: NOTE_INTERVAL,
        onNote: (i) => setBox(sequence[i].box),
        onEnd: () => {
          stopRef.current = null
          setIsPlaying(false)
          setBox(null)
        },
      },
    )
  }

  // Sequência com a oitava e os passos entre as notas
  const sequence = [...notes, root].map((note, i) => ({ name: names.note(note), degree: i === count ? 8 : degrees[i], tonic: i === 0 }))
  const stepLabels = steps.map((st) => t(`tools.scales.steps.${st}`))

  // Braço: posições calculadas para a tônica
  const positions = scalePositions(root)
  const position = positions.find((p) => p.id === positionId)
  const positionLabel = (p) => (p ? t('tools.scales.positions.position', { fret: toRoman(p.from) }) : t('tools.scales.positions.all'))
  const fretNotes = fretboardNotes(root, scale, position).map((n) => ({
    string: n.string,
    fret: n.fret,
    name: display === 'degrees' ? '' : names.note(notes[n.index]),
    degree: display === 'notes' ? null : degrees[n.index],
    tonic: n.index === 0,
    out: n.out,
    active: n.index === activeIndex,
  }))

  // Pauta: subindo, com os graus embaixo
  const staff = scaleStaff(root, scale)
  const staffEvents = staff.events.map((ev, i) => ({
    pitch: ev.pitch,
    name: names.note(ev.note),
    sublabel: degrees[i % count],
    highlight: i === box,
  }))

  const key = scaleKey(root, scale)
  const canPlay = synthSupported()

  return html`
    <${PageHeader}
      title=${t('tools.scales.title')}
      lead=${t('tools.scales.lead')}
      crumbs=${[
        { label: t('tools.title'), href: paths.tools },
        { label: t('tools.scales.title') },
      ]}
      crumbsLabel=${t('shell.breadcrumb')}
    />
    <${PageBody}>
      <${Box} className="tools-pick" aria-label=${t('tools.scales.pickLabel')}>
        <div class="cl-field tools-field">
          <span class="cl-field__label" id="sc-root-label">
            ${t('tools.scales.root')}
          </span>
          <div class="tools-roots" role="group" aria-labelledby="sc-root-label">
            ${roots.map((r) => html`<button key=${r.value} type="button" class="tools-root" aria-pressed=${r === root} onClick=${() => select(r, scale)}>
              <${MusicText}>${names.note(r)}</${MusicText}>
            </button>`)}
          </div>
        </div>
        <div class="cl-field tools-field">
          <span class="cl-field__label">${t('tools.scales.scale')}</span>
          <div class="tools-groups">
            ${scaleGroups.map((group) => html`<div key=${group.id} class="tools-group" role="group" aria-labelledby=${`sc-group-${group.id}`}>
              <span class="caption" id=${`sc-group-${group.id}`}>
                ${t(`tools.scales.groups.${group.id}`)}
              </span>
              <div class="tools-chips">
                ${group.scales.map((id) => html`<button key=${id} type="button" class="tools-chip" aria-pressed=${id === scale} onClick=${() => select(root, id)}>
                  ${t(`tools.scales.types.${id}`)}
                </button>`)}
              </div>
            </div>`)}
          </div>
        </div>
      </${Box}>

      <section class="rt-section" aria-labelledby="sc-title">
        <div class="cd-summary">
          <div class="tools-scale-head">
            <div>
              <h2 class="title" id="sc-title">
                <${MusicText}>${scaleName}</${MusicText}>
              </h2>
              <p class="body-sm">${t(`tools.scales.notes.${scale}`)}</p>
            </div>
            <div class="tools-actions">
              <${Button}
                size="sm"
                icon=${isPlaying ? 'stop' : 'speaker-high'}
                onClick=${play}
                disabled=${!canPlay}
                title=${canPlay ? undefined : t('tools.scales.noAudio')}
              >
                ${isPlaying ? t('tools.scales.stop') : t('tools.scales.play')}
              </${Button}>
              <${Button} size="sm" icon="metronome" href=${paths.metronome}>
                ${t('tools.scales.metronome')}
              </${Button}>
            </div>
          </div>
          <div class="cl-field tools-field">
            <span class="cl-field__label">${t('tools.scales.sequence')}</span>
            <${NoteSequence} notes=${sequence} steps=${stepLabels} label=${t('tools.scales.sequenceLabel', { scale: scaleName })} active=${box ?? undefined} />
            <span class="caption muted">${steps.includes(3) ? t('tools.scales.stepsLegendWide') : t('tools.scales.stepsLegend')}</span>
          </div>
        </div>

        <${FretboardBox}
          className="tools-board"
          title=${t('tools.scales.board')}
          controls=${html`
            <${SegmentedControl}
              options=${DISPLAYS.map((value) => ({ value, label: t(`tools.scales.display.${value}`) }))}
              value=${display}
              onChange=${setDisplay}
              label=${t('tools.scales.displayLabel')}
            />
            <${SegmentedControl}
              options=${[{ value: 'all', label: positionLabel() }, ...positions.map((p) => ({ value: p.id, label: positionLabel(p) }))]}
              value=${positionId}
              onChange=${setPositionId}
              label=${t('tools.scales.positionsLabel')}
              scroll
            />
          `}
        >
          <${ScaleFretboard} notes=${fretNotes} position=${position} label=${`${scaleName}, ${positionLabel(position)}`} />
          <p class="caption tools-caption tools-board__caption">${t('tools.scales.boardCaption')}</p>
        </${FretboardBox}>

        <${StaffBox}
          title=${t('tools.scales.staff')}
          showNamesLabel=${t('tools.scales.showNames')}
          showNames=${showNames}
          onShowNamesChange=${setShowNames}
          caption=${t('tools.scales.staffCaption')}
        >
          <${Staff}
            events=${staffEvents}
            keySignature=${staff.keySignature}
            label=${`${scaleName}: ${t('tools.scales.staff')}`}
            showNames=${showNames}
            firstX=${100 + Math.max(0, staff.keySignature.length - 3) * 11}
          />
        </${StaffBox}>

        <a class="app-link" href=${paths.fifthsOf(noteSlug(key.tonic), key.mode)}>
          ${t('tools.scales.fifthsLink')}
        </a>
      </section>
    </${PageBody}>
  `
}

startPage('scales', Scales)
