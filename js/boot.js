/* Script comum (não é módulo), carregado no <head> antes da página aparecer. */
;(function () {
  var root = document.documentElement
  // Modo claro/escuro salvo, já na primeira pintura (o resto das preferências fica em app/settings.js).
  try {
    var saved = JSON.parse(localStorage.getItem('classicista-tools:settings')) || {}
    if (saved.mode === 'light' || saved.mode === 'dark') {
      root.dataset.theme = saved.mode
      // A barra do sistema (theme-color) segue o modo escolhido, não o do aparelho.
      document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
        meta.media = meta.dataset.mode === saved.mode ? 'all' : 'not all'
      })
    }
    if (saved.language) root.lang = saved.language
  } catch {
    // Sem preferências salvas: vale o que está no HTML.
  }
  // Os navegadores não carregam módulos JavaScript de arquivos abertos direto do disco.
  if (location.protocol === 'file:') {
    document.addEventListener('DOMContentLoaded', function () {
      document.getElementById('app').innerHTML =
        '<div class="app-notice"><h1 class="heading">Abra por um servidor local</h1>' +
        '<p class="body">O navegador não carrega este app direto do disco. No terminal, dentro da pasta Tools, rode:</p>' +
        '<pre>python3 -m http.server 8000</pre>' +
        '<p class="body">Depois acesse <a href="http://localhost:8000">http://localhost:8000</a>.</p></div>'
    })
    return
  }
  // App instalável e offline (sw.js). Se o registro falhar, o app segue funcionando só com rede.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function (error) {
        console.warn('[pwa] service worker não registrado:', error)
      })
    })
  }
})()
