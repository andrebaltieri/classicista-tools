import { html } from '../../view.js'
import { Staff } from '../../components/index.js'
import { staffY, toRoman } from '../../lib/music.js'
import { FIGURES, METERS } from '../../lib/reading-training.js'
import { SIGN_GLYPHS, SMUFL } from '../../lib/smufl.js'

/*
 * Pautas do treino de leitura, desenhadas a partir das rodadas de reading-training.js.
 * Coordenadas do <Staff>: linhas em y = 40…80 (5 em 5 por grau), clave de sol com 8, glifos Bravura em 40 px.
 * Os textos de partitura (rit., D.C., dolce…) são italianos e iguais em todos os idiomas.
 */

const BOTTOM = 80
const HEAD_W = 16.9 // semibreve
const BLACK_W = 11.8 // cabeça preta e mínima
const yOf = (pitch) => staffY(pitch, BOTTOM)

const FINGERING = (n) => String.fromCharCode(0xed10 + n)
const TUPLET_3 = ''
const FLAGS = { eighth: '', sixteenth: '' }
const RESTS = { whole: '', half: '', quarter: '', eighth: '', sixteenth: '' }
const RHYTHM_HEADS = { whole: SMUFL.noteheadWhole, half: SMUFL.noteheadHalf, quarter: SMUFL.noteheadBlack, eighth: SMUFL.noteheadBlack, sixteenth: SMUFL.noteheadBlack }

/** Área visível com folga para o que fica acima e abaixo da pauta. */
const viewBox = (width, top = -6, bottom = 126) => `0 ${Math.min(-6, top)} ${width + 4} ${Math.max(126, bottom) - Math.min(-6, top)}`

/** Linha de base da articulação: centrada no primeiro espaço livre acima da cabeça (nota na linha: 1½ espaço acima; no espaço: 1). */
const articulationY = (noteY) => noteY - (Math.round(noteY) % 10 === 0 ? 15 : 10) + 3

const Mid = ({ x, y, children, className = 'st-glyph' }) => html`<text class=${`${className} rd-mid`} x=${x} y=${y}>
  ${children}
</text>`

/* ---------- Nota ---------- */

/** Uma nota (com armadura, dedilhado e sinais, se a rodada tiver). */
export function NoteStaff({ round, label }) {
  const keys = round.keySignature.length
  const fingered = !!round.fingering
  const cx = Math.max(110, 46 + keys * 11 + 52) + (fingered ? 18 : 0)
  const width = cx + 48
  const y = yOf(round.pitch)
  const above = Math.min(40, y - 6)
  const artY = articulationY(y)
  const ornY = Math.min(above - 8, (round.articulation ? artY : y) - 16)
  const below = Math.max(80, y + 6)
  const stringY = below + 22
  const dynY = Math.max(108, (fingered ? stringY : below) + 24)
  const top = round.ornament ? ornY - 22 : round.articulation ? artY - 16 : -6
  return html`<${Staff}
    fit
    className="rd-svg"
    label=${label}
    viewBox=${viewBox(width, top, (round.dynamic ? dynY : stringY) + 14)}
    width=${width}
    firstX=${cx}
    barline="final"
    keySignature=${round.keySignature}
    events=${[{ pitch: round.pitch }]}
  >
    ${round.articulation && html`<${Mid} x=${cx} y=${artY}>${SIGN_GLYPHS[round.articulation]}</${Mid}>`}
    ${round.ornament && html`<${Mid} x=${cx} y=${ornY}>${SIGN_GLYPHS[round.ornament]}</${Mid}>`}
    ${fingered && html`
      <text class="st-glyph rd-end" x=${cx - HEAD_W / 2 - (round.pitch.alter != null ? 18 : 5)} y=${y + 6}>
        ${FINGERING(round.fingering.finger)}
      </text>
      <${Mid} x=${cx} y=${stringY + 6}>${SMUFL.string(round.fingering.string)}</${Mid}>
    `}
    ${round.dynamic && html`<${Mid} x=${cx} y=${dynY}>${SIGN_GLYPHS[round.dynamic]}</${Mid}>`}
  </${Staff}>`
}

/* ---------- Acorde e escala ---------- */

export function ChordStaff({ round, label }) {
  const ys = round.pitches.map(yOf)
  return html`<${Staff}
    fit
    className="rd-svg"
    label=${label}
    viewBox=${viewBox(190, Math.min(...ys) - 30, Math.max(...ys) + 26)}
    width=${190}
    firstX=${124}
    barline="final"
    events=${[{ pitches: round.pitches }]}
  />`
}

export function ScaleStaff({ round, label }) {
  const keys = round.keySignature.length
  const spacing = round.pitches.length > 8 ? 30 : 36
  const firstX = 46 + keys * 11 + 32
  const width = firstX + spacing * (round.pitches.length - 1) + 28
  const ys = round.pitches.map(yOf)
  return html`<${Staff}
    fit
    className="rd-svg"
    label=${label}
    viewBox=${viewBox(width, Math.min(...ys) - 30, Math.max(...ys) + 26)}
    width=${width}
    firstX=${firstX}
    spacing=${spacing}
    barline="final"
    keySignature=${round.keySignature}
    events=${round.pitches.map((pitch) => ({ pitch }))}
  />`
}

/* ---------- Ritmo ---------- */

const NOTE_Y = 65 // Lá4: todas as figuras na mesma altura, hastes para cima
const STEM_TOP = 30
const beamable = (id) => {
  const f = FIGURES[id]
  return !f.rest && (f.base === 'eighth' || f.base === 'sixteenth')
}

/**
 * Grupos de colcheias/semicolcheias ligadas por barra: notas seguidas dentro do mesmo tempo
 * (no 6/8, o tempo é a semínima pontuada) ou da mesma tercina.
 */
function beamGroups(events, meter) {
  const { beat } = METERS[meter]
  const groups = []
  let current = []
  const flush = () => {
    if (current.length >= 2) groups.push(current)
    current = []
  }
  events.forEach((e, i) => {
    if (!beamable(e.id)) return flush()
    const prev = current.length ? events[current.at(-1)] : null
    const sameGroup = prev && (e.tuplet || prev.tuplet ? e.tuplet === prev.tuplet : Math.floor(e.at / beat) === Math.floor(prev.at / beat))
    if (!sameGroup) flush()
    current.push(i)
  })
  flush()
  return groups
}

/** Um compasso de ritmo com hastes, bandeirolas, barras, pontos, pausas e tercinas; `highlight` destaca uma figura. */
export function RhythmStaff({ round, label }) {
  const { events, meter, highlight } = round
  const m = METERS[meter]
  const xs = []
  let x = 74
  events.forEach((e) => {
    xs.push(x)
    x += 16 + e.units * 5
  })
  const width = Math.max(x + 8, 200)
  const groups = beamGroups(events, meter)
  const inBeam = new Set(groups.flat())
  const stemX = (i) => xs[i] + BLACK_W - 0.6

  const figures = events.map((e, i) => {
    const f = FIGURES[e.id]
    const gx = xs[i]
    if (f.rest) {
      return html`<text key=${i} class="st-glyph" x=${gx} y=${f.base === 'whole' ? 50 : 60}>
        ${RESTS[f.base]}
      </text>`
    }
    const headW = f.base === 'whole' ? HEAD_W : BLACK_W
    return html`<g key=${i}>
      <text class="st-glyph" x=${gx} y=${NOTE_Y}>
        ${RHYTHM_HEADS[f.base]}
      </text>
      ${f.base !== 'whole' && html`<line class="rd-stem" x1=${stemX(i)} y1=${NOTE_Y - 1.5} x2=${stemX(i)} y2=${STEM_TOP} />`}
      ${FLAGS[f.base] && !inBeam.has(i) && html`<text class="st-glyph" x=${stemX(i) - 0.6} y=${STEM_TOP}>
        ${FLAGS[f.base]}
      </text>`}
      ${f.dotted && html`<text class="st-glyph" x=${gx + headW + 4} y=${NOTE_Y}>
        ${SMUFL.augmentationDot}
      </text>`}
    </g>`
  })

  const beams = groups.map((g, k) => {
    const first = g[0]
    const last = g.at(-1)
    const secondary = []
    g.forEach((i, n) => {
      if (FIGURES[events[i].id].base !== 'sixteenth') return
      const next = g[n + 1]
      const prev = g[n - 1]
      const nextIs16 = next != null && FIGURES[events[next].id].base === 'sixteenth'
      const prevIs16 = prev != null && FIGURES[events[prev].id].base === 'sixteenth'
      if (nextIs16) secondary.push([stemX(i) - 0.6, stemX(next) + 0.6])
      else if (!prevIs16) secondary.push(next != null ? [stemX(i) - 0.6, stemX(i) + 8] : [stemX(i) - 8, stemX(i) + 0.6])
    })
    const tuplet = events[first].tuplet
    return html`<g key=${k}>
      <rect class="rd-beam" x=${stemX(first) - 0.6} y=${STEM_TOP} width=${stemX(last) - stemX(first) + 1.2} height=${5} />
      ${secondary.map(([a, b], s) => html`<rect key=${s} class="rd-beam" x=${a} y=${STEM_TOP + 7.5} width=${b - a} height=${5} />`)}
      ${tuplet && html`<${Mid} x=${(stemX(first) + stemX(last)) / 2} y=${STEM_TOP - 5}>${TUPLET_3}</${Mid}>`}
    </g>`
  })

  let mark = null
  if (highlight != null) {
    const e = events[highlight]
    const f = FIGURES[e.id]
    const hx = xs[highlight] - 7
    const hw = (f.base === 'whole' ? HEAD_W : BLACK_W) + (f.dotted ? 12 : 0) + (FLAGS[f.base] && !f.rest ? 8 : 0) + 14
    mark = html`
      <rect class="rd-hl" x=${hx} y=${18} width=${hw} height=${84} />
      <line class="rd-mark" x1=${hx} y1=${108} x2=${hx + hw} y2=${108} />
    `
  }

  return html`<${Staff} fit className="rd-svg" label=${label} viewBox=${viewBox(width)} width=${width} barline="final" events=${[]}>
    ${mark}
    <text class="st-glyph" x=${40} y=${50}>
      ${SMUFL.timeSig(m.top)}
    </text>
    <text class="st-glyph" x=${40} y=${70}>
      ${SMUFL.timeSig(m.bottom)}
    </text>
    ${figures}
    ${beams}
  </${Staff}>`
}

/* ---------- Sinais ---------- */

const TEXT_SIGNS = { ritardando: 'rit.', accelerando: 'accel.', 'a-tempo': 'a tempo', dolce: 'dolce', 'da-capo': 'D.C.', 'dal-segno': 'D.S.', fine: 'Fine' }

/** Um sinal sobre uma nota (ou duas, para crescendo, diminuendo e ligadura). */
export function SignStaff({ round, label }) {
  const { sign, pitch, detail } = round
  const y = yOf(pitch)
  const above = Math.min(40, y - 6)
  const two = sign === 'crescendo' || sign === 'diminuendo' || sign === 'slur'

  if (two) {
    const second = sign === 'slur' ? { G4: 'C5', A4: 'D5', B4: 'E5', C5: 'A4', D5: 'B4' }[pitch] : pitch
    const y2 = yOf(second)
    const x1 = 96
    const x2 = 160
    let extra
    if (sign === 'slur') {
      const top = Math.min(y, y2) - 22
      extra = html`<path class="rd-curve" d=${`M ${x1} ${y - 9} Q ${(x1 + x2) / 2} ${top} ${x2} ${y2 - 9}`} />`
    } else {
      const open = sign === 'crescendo' ? x2 + 6 : x1 - 6
      const point = sign === 'crescendo' ? x1 - 6 : x2 + 6
      extra = html`<polyline class="rd-curve" points=${`${open},${100} ${point},${106} ${open},${112}`} />`
    }
    return html`<${Staff} fit className="rd-svg" label=${label} viewBox=${viewBox(210, -6, 126)} width=${210} firstX=${x1} spacing=${x2 - x1} barline="final" events=${[{ pitch }, { pitch: second }]}>
      ${extra}
    </${Staff}>`
  }

  const cx = 120
  const width = 190
  let head = 'whole'
  let barline = 'final'
  let marks = null
  switch (sign) {
    case 'pp':
    case 'p':
    case 'mp':
    case 'mf':
    case 'f':
    case 'ff':
    case 'sfz':
      marks = html`<${Mid} x=${cx} y=${Math.max(108, y + 28)}>${SIGN_GLYPHS[sign]}</${Mid}>`
      break
    case 'staccato':
    case 'accent':
    case 'tenuto':
    case 'marcato':
      marks = html`<${Mid} x=${cx} y=${articulationY(y)}>${SIGN_GLYPHS[sign]}</${Mid}>`
      break
    case 'trill':
    case 'mordent':
    case 'turn':
    case 'fermata':
      marks = html`<${Mid} x=${cx} y=${above - 8}>${SIGN_GLYPHS[sign]}</${Mid}>`
      break
    case 'appoggiatura':
      marks = html`<text class="st-glyph rd-grace" x=${cx - HEAD_W / 2 - 22} y=${y - 5}>
        ${SIGN_GLYPHS.appoggiatura}
      </text>`
      break
    case 'ritardando':
    case 'accelerando':
    case 'a-tempo':
      marks = html`<text class="rd-expr" x=${cx - HEAD_W / 2} y=${Math.min(24, above - 10)}>
        ${TEXT_SIGNS[sign]}
      </text>`
      break
    case 'dolce':
      marks = html`<text class="rd-expr" x=${cx - HEAD_W / 2} y=${Math.max(108, y + 26)}>
        ${TEXT_SIGNS[sign]}
      </text>`
      break
    case 'da-capo':
    case 'dal-segno':
    case 'fine':
      marks = html`<text class="rd-expr rd-end" x=${width} y=${Math.max(108, y + 26)}>
        ${TEXT_SIGNS[sign]}
      </text>`
      break
    case 'repeat':
      barline = 'none'
      marks = html`<text class="st-glyph" x=${width - 14} y=${BOTTOM}>
        ${SIGN_GLYPHS.repeat}
      </text>`
      break
    case 'segno':
    case 'coda':
      marks = html`<${Mid} x=${cx} y=${Math.min(26, above - 8)}>${SIGN_GLYPHS[sign]}</${Mid}>`
      break
    case 'barre':
      marks = html`<text class="rd-tech" x=${cx - HEAD_W / 2} y=${Math.min(24, above - 10)}>
        ${`C ${toRoman(detail.fret)}`}
      </text>`
      break
    case 'harmonic':
      head = 'diamond'
      marks = html`<text class="rd-expr" x=${cx - HEAD_W / 2} y=${Math.min(24, above - 10)}>
        harm.
      </text>`
      break
    case 'string-number':
      marks = html`<${Mid} x=${cx} y=${Math.max(104, y + 26)}>${SMUFL.string(detail.string)}</${Mid}>`
      break
    case 'pluck':
      marks = html`<text class="rd-expr rd-mid" x=${cx} y=${above - 6}>
        ${detail.pluck}
      </text>`
      break
    case 'finger':
      marks = html`<text class="st-glyph rd-end" x=${cx - HEAD_W / 2 - 5} y=${y + 6}>
        ${FINGERING(detail.finger)}
      </text>`
      break
    default:
      break
  }
  return html`<${Staff} fit className="rd-svg" label=${label} viewBox=${viewBox(width)} width=${width} firstX=${cx} barline=${barline} events=${[{ pitch, head }]}>
    ${marks}
  </${Staff}>`
}
