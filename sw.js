/**
 * Service worker: deixa o app instalável e funcionando sem internet.
 *
 * - Na instalação, guarda uma cópia completa do app (FILES). Ela só muda quando VERSION muda, então
 *   nunca mistura arquivos de publicações diferentes.
 * - Com rede, tudo vem do servidor. A cópia entra quando a rede falha ou a página demora demais;
 *   nesse caso, os módulos, estilos e fontes daquela página também saem da cópia.
 *
 * A cada publicação: mude VERSION e confira FILES.
 */
const VERSION = '2026-12-21'

const CACHE_PREFIX = 'classicista-tools:offline:'
const CACHE = CACHE_PREFIX + VERSION
/** Espera máxima pela página na rede antes de abrir a cópia offline. */
const PAGE_TIMEOUT_MS = 4000

const FILES = [
  'chords.html',
  'circle-of-fifths.html',
  'ear-training.html',
  'fretboard.html',
  'index.html',
  'metronome.html',
  'reading.html',
  'scales.html',
  'tuner.html',
  'manifests/de.json',
  'manifests/en.json',
  'manifests/es.json',
  'manifests/it.json',
  'manifests/pt-BR.json',
  'css/base.css',
  'css/components.css',
  'css/layout.css',
  'css/music.css',
  'css/theme.css',
  'css/tokens.css',
  'css/tools.css',
  'css/training.css',
  'js/boot.js',
  'js/view.js',
  'js/app/paths.js',
  'js/app/settings.js',
  'js/app/start-page.js',
  'js/app/tool-list.js',
  'js/app/use-i18n.js',
  'js/app/use-pitch-detector.js',
  'js/app/use-search-params.js',
  'js/components/index.js',
  'js/components/layout/BrandLogo.js',
  'js/components/layout/HeaderStaff.js',
  'js/components/layout/Menu.js',
  'js/components/layout/Page.js',
  'js/components/music/ChordDiagram.js',
  'js/components/music/CircleOfFifths.js',
  'js/components/music/ScaleFretboard.js',
  'js/components/music/Staff.js',
  'js/components/music/Theory.js',
  'js/components/tools/Metronome.js',
  'js/components/tools/ToolCard.js',
  'js/components/tools/Tuner.js',
  'js/components/training/Answers.js',
  'js/components/training/Fretboard.js',
  'js/components/training/Round.js',
  'js/components/training/TypeCheckGroup.js',
  'js/components/ui/Box.js',
  'js/components/ui/Breadcrumbs.js',
  'js/components/ui/Button.js',
  'js/components/ui/Callout.js',
  'js/components/ui/Checkbox.js',
  'js/components/ui/ChoiceList.js',
  'js/components/ui/Field.js',
  'js/components/ui/Icon.js',
  'js/components/ui/IconButton.js',
  'js/components/ui/ModeTabs.js',
  'js/components/ui/MusicText.js',
  'js/components/ui/RangeSlider.js',
  'js/components/ui/SegmentedControl.js',
  'js/components/ui/Stepper.js',
  'js/components/ui/Tag.js',
  'js/components/ui/icons.js',
  'js/components/ui/index.js',
  'js/data/chords.js',
  'js/data/scales.js',
  'js/data/theory.js',
  'js/data/tools.js',
  'js/data/training.js',
  'js/i18n/de.js',
  'js/i18n/en.js',
  'js/i18n/es.js',
  'js/i18n/index.js',
  'js/i18n/it.js',
  'js/i18n/pt-BR.js',
  'js/lib/cx.js',
  'js/lib/ear-training.js',
  'js/lib/fretboard-training.js',
  'js/lib/metronome-worker.js',
  'js/lib/metronome.js',
  'js/lib/music.js',
  'js/lib/note-names.js',
  'js/lib/pitch.js',
  'js/lib/reading-training.js',
  'js/lib/smufl.js',
  'js/lib/synth.js',
  'js/pages/chords.js',
  'js/pages/circle-of-fifths.js',
  'js/pages/ear-training.js',
  'js/pages/fretboard.js',
  'js/pages/index.js',
  'js/pages/metronome.js',
  'js/pages/reading.js',
  'js/pages/scales.js',
  'js/pages/tuner.js',
  'js/pages/parts/reading-staves.js',
  'js/pages/parts/training-parts.js',
  'assets/favicon.svg',
  'assets/fonts/Bravura.woff2',
  'assets/fonts/BravuraText.woff2',
  'assets/fonts/EBGaramond-Italic-Variable.woff2',
  'assets/fonts/EBGaramond-Variable.woff2',
  'assets/fonts/Edwin-Bold.woff2',
  'assets/fonts/Inter-Variable.woff2',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/logos/wordmark-black.png',
  'assets/logos/wordmark-white.png',
]

/** Páginas abertas a partir da cópia offline (ids de cliente). */
const offlineClients = new Set()

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      // `reload` ignora o cache HTTP: a cópia precisa ser a que acabou de ser publicada.
      await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE).map((name) => caches.delete(name)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(request.mode === 'navigate' ? openPage(event) : loadFile(event))
})

async function openPage({ request, resultingClientId }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS)
  try {
    return await fetch(request, { signal: controller.signal })
  } catch (error) {
    const copy = await findPage(new URL(request.url))
    if (!copy) throw error
    offlineClients.add(resultingClientId)
    return copy
  } finally {
    clearTimeout(timer)
  }
}

async function loadFile({ request, clientId }) {
  if (offlineClients.has(clientId)) return (await findFile(request.url)) ?? fetch(request)
  try {
    return await fetch(request)
  } catch (error) {
    const copy = await findFile(request.url)
    if (!copy) throw error
    return copy
  }
}

/** Arquivo na cópia offline; os parâmetros (`?root=a`) não contam. */
async function findFile(url) {
  const cache = await caches.open(CACHE)
  return cache.match(url, { ignoreSearch: true })
}

/** Página na cópia offline: aceita a raiz e endereços sem `.html`; endereço desconhecido vai para a inicial. */
async function findPage(url) {
  const file = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname
  const copy = (await findFile(new URL(file, url))) ?? (await findFile(new URL(`${file}.html`, url)))
  if (!copy) return Response.redirect(new URL('index.html', self.registration.scope))
  // O navegador recusa abrir página com resposta redirecionada (hospedagens que tiram o `.html`).
  return copy.redirected ? new Response(copy.body, { status: copy.status, headers: copy.headers }) : copy
}
