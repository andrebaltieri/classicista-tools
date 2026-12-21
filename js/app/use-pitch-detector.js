import { useCallback, useEffect, useRef, useState } from '../view.js'
import { createPitchDetector } from '../lib/pitch.js'
import { centsBetween } from '../lib/music.js'

const FFT_SIZE = 4096
/** Leituras guardadas para a mediana (suaviza a agulha). */
const HISTORY = 5
/** Salto maior que isso (em cents) é nota nova: a mediana recomeça. */
const JUMP_CENTS = 80
/** Por quanto tempo a última leitura continua na tela depois que o som some. */
const HOLD_MS = 600
/** Intervalo mínimo entre atualizações de estado (≈ 30 por segundo). */
const FRAME_MS = 33

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/**
 * Escuta o microfone e detecta a frequência fundamental.
 * Liga sozinho ao montar e solta o microfone ao pausar ou sair da tela.
 *
 * @returns {{
 *   status: 'starting'|'listening'|'paused'|'denied'|'unsupported'|'error',
 *   frequency: number|null,
 *   start: () => void,
 *   stop: () => void,
 * }}
 */
export function usePitchDetector() {
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.AudioContext !== 'undefined'
  const [status, setStatus] = useState(supported ? 'starting' : 'unsupported')
  const [frequency, setFrequency] = useState(null)
  const sessionRef = useRef(null)

  const release = useCallback(() => {
    const s = sessionRef.current
    sessionRef.current = null
    if (!s) return
    s.cancelled = true
    cancelAnimationFrame(s.frame)
    s.stream?.getTracks().forEach((track) => track.stop())
    s.context?.close().catch(() => {})
  }, [])

  const listen = useCallback(async () => {
    release()
    const s = { cancelled: false }
    sessionRef.current = s
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      s.stream = stream
      if (s.cancelled) return release()
      const context = new AudioContext()
      s.context = context
      if (context.state === 'suspended') await context.resume().catch(() => {})
      if (s.cancelled) return

      const analyser = context.createAnalyser()
      analyser.fftSize = FFT_SIZE
      context.createMediaStreamSource(stream).connect(analyser)
      const buffer = new Float32Array(analyser.fftSize)
      const detect = createPitchDetector({ sampleRate: context.sampleRate, size: buffer.length })

      const history = []
      let lastHeard = 0
      let lastFrame = 0
      let shown = null

      const tick = (now) => {
        if (s.cancelled) return
        s.frame = requestAnimationFrame(tick)
        if (now - lastFrame < FRAME_MS) return
        lastFrame = now

        analyser.getFloatTimeDomainData(buffer)
        const result = detect(buffer)
        let next = shown
        if (result && result.clarity > 0.85) {
          const prev = history.at(-1)
          if (prev && Math.abs(centsBetween(result.frequency, prev)) > JUMP_CENTS) history.length = 0
          history.push(result.frequency)
          if (history.length > HISTORY) history.shift()
          lastHeard = now
          next = median(history)
        } else if (now - lastHeard > HOLD_MS) {
          history.length = 0
          next = null
        }
        if (next !== shown) {
          shown = next
          setFrequency(next)
        }
      }
      setStatus('listening')
      s.frame = requestAnimationFrame(tick)
    } catch (error) {
      if (s.cancelled) return
      release()
      const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError'
      setStatus(denied ? 'denied' : 'error')
    }
  }, [release])

  const start = useCallback(() => {
    if (!supported) return
    setStatus('starting')
    listen()
  }, [supported, listen])

  const stop = useCallback(() => {
    release()
    setFrequency(null)
    setStatus('paused')
  }, [release])

  useEffect(() => {
    // `listen` só muda o estado depois de esperar o microfone (assíncrono), não durante o efeito.
    if (supported) listen()
    return release
  }, [supported, listen, release])

  return { status, frequency, start, stop }
}
