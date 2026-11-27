import { assetUrl } from '../assetUrl.ts'
import type { SoundName } from '../audio.ts'

const discoveryCue = 'got-bunny'
let context: AudioContext | undefined, gain: GainNode | undefined
let muted = false, nextStart = 0
let scheduling: Promise<void> | undefined
const buffers = new Map<string, Promise<AudioBuffer>>()
const sources = new Set<AudioBufferSourceNode>()

function audioContext() {
  if (!context) {
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) throw new Error('Web Audio unavailable')
    context = new Audio(); gain = context.createGain(); gain.gain.value = muted ? 0 : 1; gain.connect(context.destination)
  }
  return context
}
function buffer(name: string) {
  if (!buffers.has(name)) buffers.set(name, fetch(assetUrl(`audio/${name}.mp3`)).then(response => {
    if (!response.ok) throw new Error(`Discovery sound unavailable: ${name}`)
    return response.arrayBuffer()
  }).then(bytes => audioContext().decodeAudioData(bytes)))
  return buffers.get(name)!
}

export function preloadDiscoveryAudio() {
  try { audioContext(); void buffer(discoveryCue).catch(error => console.warn('Discovery preload failed; using normal audio:', error)) }
  catch (error) { console.warn('Discovery preload unavailable; using normal audio:', error) }
}
export function resumeDiscoveryAudio() { if (context?.state === 'suspended') void context.resume().catch(error => console.warn('Discovery audio resume blocked:', error)) }
export function setDiscoveryMuted(value: boolean) { muted = value; if (gain) gain.gain.value = value ? 0 : 1 }

export function playDiscovery(playSound: (name: SoundName) => HTMLAudioElement) {
  if (muted) return
  const fallback = () => { if (!muted) playSound(discoveryCue) }
  try {
    const ctx = audioContext()
    // Resume in the user's input task, before awaiting decoded assets.
    const resumed = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()
    const decoded = Promise.all([resumed, buffer(discoveryCue)]).then(data => ({ data, error: undefined }), error => ({ data: undefined, error }))
    scheduling = (scheduling ?? Promise.resolve()).then(async () => {
      const result = await decoded
      if (!result.data) throw result.error
      const [, found] = result.data
      if (muted) return
      const start = Math.max(ctx.currentTime, nextStart)
      const source = ctx.createBufferSource()
      source.buffer = found
      source.connect(gain!)
      sources.add(source)
      source.onended = () => { sources.delete(source); source.disconnect() }
      source.start(start)
      nextStart = start + found.duration
    }).catch(error => { console.warn('Discovery playback fallback:', error); fallback() })
  } catch { fallback() }
}

if (import.meta.hot) import.meta.hot.dispose(() => { sources.forEach(source => source.stop()); void context?.close() })
