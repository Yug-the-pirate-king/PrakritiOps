// Read-aloud using the browser's built-in Web Speech API (free, works offline
// with on-device voices). Marathi voices are missing on many phones, so we fall
// back to a Hindi voice (same Devanagari script) and tell the user.

function loadVoices() {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis
    const voices = synth.getVoices()
    if (voices.length) return resolve(voices)
    const done = () => resolve(synth.getVoices())
    synth.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500) // some browsers never fire voiceschanged
  })
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/**
 * Speak text. Returns { usedFallback } so the UI can show a hint.
 * @param {string} text
 * @param {string} langCode  'en-IN' | 'hi-IN' | 'mr-IN'
 * @param {{onEnd?: () => void}} opts
 */
export async function speak(text, langCode, { onEnd } = {}) {
  if (!isSpeechSupported()) return { supported: false }
  const synth = window.speechSynthesis
  synth.cancel()

  const voices = await loadVoices()
  const base = langCode.split('-')[0]
  let voice = voices.find((v) => v.lang?.toLowerCase().startsWith(base))
  let usedFallback = false
  let lang = langCode

  if (!voice && base === 'mr') {
    voice = voices.find((v) => v.lang?.toLowerCase().startsWith('hi'))
    if (voice) {
      usedFallback = true
      lang = 'hi-IN'
    }
  }

  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = lang
  if (voice) utter.voice = voice
  utter.rate = 0.9 // slightly slower — easier to follow in panic
  utter.onend = () => onEnd?.()
  utter.onerror = () => onEnd?.()
  synth.speak(utter)
  return { supported: true, usedFallback }
}

export function stopSpeaking() {
  if (isSpeechSupported()) window.speechSynthesis.cancel()
}
