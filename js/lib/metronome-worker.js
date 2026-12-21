/**
 * Relógio do metrônomo. Roda num Web Worker porque o navegador segura os timers da aba em
 * segundo plano (1 por segundo), o que faria o metrônomo atrasar ao trocar de aba.
 * Mensagens: { interval } muda o intervalo (ms), 'start' e 'stop'. Responde 'tick'.
 */
let timer = null
let interval = 25

self.onmessage = (event) => {
  const data = event.data
  if (data === 'start') {
    clearInterval(timer)
    timer = setInterval(() => self.postMessage('tick'), interval)
  } else if (data === 'stop') {
    clearInterval(timer)
    timer = null
  } else if (data && typeof data.interval === 'number') {
    interval = data.interval
    if (timer) {
      clearInterval(timer)
      timer = setInterval(() => self.postMessage('tick'), interval)
    }
  }
}
