/**
 * Detecção de altura (frequência fundamental) pelo algoritmo YIN
 * (de Cheveigné & Kawahara, 2002), adequado a cordas de violão.
 */

/**
 * Cria um detector com buffers pré-alocados para um tamanho de janela fixo.
 *
 * @param {object} options
 * @param {number} options.sampleRate
 * @param {number} options.size         amostras por janela
 * @param {number} [options.minFrequency=60]
 * @param {number} [options.maxFrequency=1100]
 * @param {number} [options.threshold=0.12]  limiar da diferença normalizada (menor = mais exigente)
 * @param {number} [options.minRms=0.008]    abaixo disso é silêncio
 * @returns {(buffer: Float32Array) => ({ frequency: number, clarity: number } | null)}
 */
export function createPitchDetector({ sampleRate, size, minFrequency = 60, maxFrequency = 1100, threshold = 0.12, minRms = 0.008 }) {
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequency))
  const tauMax = Math.min(Math.floor(sampleRate / minFrequency), Math.floor(size / 2))
  const window = size - tauMax
  const diff = new Float32Array(tauMax + 1)

  return function detect(buffer) {
    let sum = 0
    for (let i = 0; i < size; i++) sum += buffer[i] * buffer[i]
    if (Math.sqrt(sum / size) < minRms) return null

    // Função diferença
    for (let tau = 1; tau <= tauMax; tau++) {
      let d = 0
      for (let i = 0; i < window; i++) {
        const delta = buffer[i] - buffer[i + tau]
        d += delta * delta
      }
      diff[tau] = d
    }

    // Diferença normalizada pela média cumulativa
    diff[0] = 1
    let running = 0
    for (let tau = 1; tau <= tauMax; tau++) {
      running += diff[tau]
      diff[tau] = running ? (diff[tau] * tau) / running : 1
    }

    // Primeiro mínimo abaixo do limiar
    let tau = -1
    for (let t = tauMin; t <= tauMax; t++) {
      if (diff[t] < threshold) {
        while (t + 1 <= tauMax && diff[t + 1] < diff[t]) t++
        tau = t
        break
      }
    }
    if (tau < 0) return null

    // Interpolação parabólica em torno do mínimo
    let refined = tau
    if (tau > 1 && tau < tauMax) {
      const a = diff[tau - 1]
      const b = diff[tau]
      const c = diff[tau + 1]
      const denom = a + c - 2 * b
      if (denom) refined = tau + (a - c) / (2 * denom)
    }

    return { frequency: sampleRate / refined, clarity: 1 - diff[tau] }
  }
}
