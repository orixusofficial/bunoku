import musicUrl from './audio/garden-loop.webm?url'
import gotBunnyUrl from '../public/audio/got-bunny.mp3?url'

export type AudioPreferences = { effects: boolean; music: boolean; effectsVolume: number; musicVolume: number }
export type AudioCue = 'button' | 'bunny' | 'paw' | 'remove' | 'mistake' | 'complete' | 'daily' | 'back' | 'settings' | 'undo' | 'restart'
const keys = { effects: 'bunoku.soundEffectsEnabled', music: 'bunoku.musicEnabled',
  effectsVolume: 'bunoku.3d.effectsVolume', musicVolume: 'bunoku.3d.musicVolume' }
const files = import.meta.glob<string>('./audio/{mistake,complete}.wav', { eager: true, import: 'default', query: '?url' })

function readPreferences(): AudioPreferences {
  const defaults = { effects: true, music: true, effectsVolume: .55, musicVolume: .18 }
  try {
    for (const key of ['effects', 'music'] as const) {
      const value = localStorage.getItem(keys[key])
      if (value === 'true' || value === 'false') defaults[key] = value === 'true'
    }
    for (const key of ['effectsVolume', 'musicVolume'] as const) {
      const raw = localStorage.getItem(keys[key])
      if (raw !== null && Number.isFinite(Number(raw))) defaults[key] = Math.max(0, Math.min(1, Number(raw)))
    }
  } catch { /* Session preferences still work when storage is blocked. */ }
  return defaults
}

let preferences = readPreferences()
const listeners = new Set<() => void>()
export const audioPreferences = () => preferences
export const subscribeAudio = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
let context: AudioContext | undefined
let effectsGain: GainNode | undefined
let musicGain: GainNode | undefined
let musicFilter: BiquadFilterNode | undefined
let musicSource: AudioBufferSourceNode | undefined
let rewardMuted = false
let gameplay = false
let unlocked = false
let running = false
let musicPending = false
const buffers = new Map<string, Promise<AudioBuffer | null>>()
const active = new Set<AudioScheduledSourceNode>()
const lastCue = new Map<AudioCue, number>()
let discoveryQueue = Promise.resolve()
let discoveryEnd = 0
let discoveryGeneration = 0
const discoverySources = new Set<AudioBufferSourceNode>()

function decode(url: string) {
  let pending = buffers.get(url)
  if (!pending) {
    pending = fetch(url).then((response) => {
      if (!response.ok) throw Error(`Audio unavailable: ${response.status}`)
      return response.arrayBuffer()
    }).then((bytes) => context!.decodeAudioData(bytes)).catch((error: unknown) => {
      console.warn('Bunoku audio could not load', error)
      return null
    })
    buffers.set(url, pending)
  }
  return pending
}

function applyLevels() {
  if (!context) return
  const now = context.currentTime
  effectsGain!.gain.setTargetAtTime(preferences.effects && !rewardMuted && !document.hidden ? preferences.effectsVolume * .5 : 0, now, .012)
  musicGain!.gain.setTargetAtTime(preferences.music && !rewardMuted && !document.hidden ? preferences.musicVolume * (gameplay ? .23 : .4) : 0, now, .06)
  musicFilter!.frequency.setTargetAtTime(gameplay ? 1400 : 3600, now, .25)
}

async function startMusic() {
  if (!unlocked || !running || !preferences.music || document.hidden || musicSource || musicPending) return
  musicPending = true
  try {
    const buffer = await decode(musicUrl)
    if (!buffer || !running || !preferences.music || document.hidden || musicSource) return
    const source = context!.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopEnd = Math.min(32, buffer.duration)
    source.connect(musicGain!)
    source.start()
    musicSource = source
  } finally { musicPending = false }
}

export function updateAudioPreferences(change: Partial<AudioPreferences>) {
  preferences = { ...preferences, ...change }
  preferences.effectsVolume = Math.max(0, Math.min(1, preferences.effectsVolume))
  preferences.musicVolume = Math.max(0, Math.min(1, preferences.musicVolume))
  for (const key of Object.keys(change) as (keyof AudioPreferences)[]) {
    try { localStorage.setItem(keys[key], String(preferences[key])) } catch { /* Retain session settings. */ }
  }
  if (!preferences.effects) stopEffects()
  applyLevels()
  void startMusic()
  listeners.forEach((listener) => listener())
}

export function setRewardAudioMuted(muted: boolean) {
  rewardMuted = muted
  if (muted) stopEffects()
  applyLevels()
  if (muted && context) {
    effectsGain!.gain.cancelScheduledValues(context.currentTime)
    musicGain!.gain.cancelScheduledValues(context.currentTime)
    effectsGain!.gain.setValueAtTime(0, context.currentTime)
    musicGain!.gain.setValueAtTime(0, context.currentTime)
  }
}

export function setAudioScene(inGameplay: boolean) {
  gameplay = inGameplay
  applyLevels()
}

function stopEffects() {
  cancelDiscoveryAudio()
  active.forEach((source) => { try { source.stop() } catch { /* Source already ended. */ } })
  active.clear()
}

function track(source: AudioScheduledSourceNode) {
  active.add(source)
  source.addEventListener('ended', () => { active.delete(source); source.disconnect() }, { once: true })
}

function tones(cue: AudioCue) {
  const ctx = context!
  const now = ctx.currentTime
  const melodies: Partial<Record<AudioCue, number[]>> = {
    daily: [659.25, 880, 1174.66, 1318.51], restart: [392, 523.25],
  }
  const pitches = melodies[cue] ?? [cue === 'paw' ? 300 : cue === 'back' || cue === 'undo' ? 430 : cue === 'settings' ? 620 : 560]
  return pitches.map((frequency, index) => {
    const oscillator = ctx.createOscillator()
    const envelope = ctx.createGain()
    const start = now + index * .065
    const length = pitches.length > 1 ? .23 : .085
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(frequency, start)
    oscillator.frequency.exponentialRampToValueAtTime(frequency * (cue === 'remove' ? 1.25 : .65), start + length)
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(cue === 'paw' ? .13 : .23, start + .005)
    envelope.gain.exponentialRampToValueAtTime(.0001, start + length)
    oscillator.connect(envelope)
    envelope.connect(effectsGain!)
    track(oscillator)
    oscillator.onended = () => envelope.disconnect()
    oscillator.start(start)
    oscillator.stop(start + length + .01)
    return oscillator
  })
}

export function playCue(cue: AudioCue, after?: () => void) {
  let cancelled = false
  let current: AudioBufferSourceNode | undefined
  let layers: AudioScheduledSourceNode[] = []
  const cancel = { pause() {
    cancelled = true
    for (const source of [...layers, ...(current ? [current] : [])]) {
      try { source.stop() } catch { /* Already ended. */ }
    }
  } }
  if (!unlocked || !running || !preferences.effects || rewardMuted || preferences.effectsVolume === 0 || document.hidden) return cancel
  const now = performance.now()
  if (now - (lastCue.get(cue) ?? -Infinity) < (cue === 'paw' || cue === 'remove' ? 40 : 25)) return cancel
  lastCue.set(cue, now)
  if (active.size > 12) return cancel
  const url = cue === 'bunny' ? gotBunnyUrl : files[`./audio/${cue}.wav`]
  if (!url) layers = tones(cue)
  else void decode(url).then((buffer) => {
    if (cancelled || !running || !preferences.effects || rewardMuted || document.hidden) return
    if (!buffer) {
      if (cue !== 'bunny') layers = tones(cue === 'complete' ? 'daily' : 'button')
      return
    }
    current = context!.createBufferSource()
    current.buffer = buffer
    current.connect(effectsGain!)
    track(current)
    if (after) current.addEventListener('ended', () => {
      if (!cancelled && running && preferences.effects && !rewardMuted && !document.hidden) after()
    }, { once: true })
    current.start()
  })
  return cancel
}

export function cancelDiscoveryAudio() {
  discoveryGeneration++
  discoveryEnd = 0
  for (const source of discoverySources) {
    try { source.stop() } catch { /* Already ended. */ }
  }
  discoverySources.clear()
}

export function discoverySound(completed = false) {
  if (!unlocked || !running || !preferences.effects || rewardMuted || preferences.effectsVolume === 0 || document.hidden) return
  const generation = discoveryGeneration
  discoveryQueue = discoveryQueue.then(async () => {
    const urls = [gotBunnyUrl, ...(completed ? [files['./audio/complete.wav']] : [])]
    const decoded = await Promise.all(urls.map(decode))
    if (generation !== discoveryGeneration || !running || !preferences.effects || rewardMuted || document.hidden) return
    let when = Math.max(context!.currentTime, discoveryEnd)
    decoded.forEach((buffer, index) => {
      if (!buffer) return
      const source = context!.createBufferSource()
      const gain = context!.createGain()
      gain.gain.value = index === 0 ? 1 : .7
      source.buffer = buffer
      source.connect(gain)
      gain.connect(effectsGain!)
      discoverySources.add(source)
      track(source)
      source.addEventListener('ended', () => { discoverySources.delete(source); gain.disconnect() }, { once: true })
      source.start(when)
      when += buffer.duration
    })
    discoveryEnd = when
  }).catch((error: unknown) => console.warn('Bunoku discovery audio unavailable', error))
}

export function initializeLevelAudio() {
  running = true
  function unlock(event: Event) {
    if (!event.isTrusted) return
    try {
      if (!context) {
        context = new AudioContext()
        effectsGain = context.createGain()
        musicGain = context.createGain()
        effectsGain.gain.value = 0
        musicGain.gain.value = 0
        musicFilter = context.createBiquadFilter()
        musicFilter.type = 'lowpass'
        musicFilter.Q.value = .5
        effectsGain.connect(context.destination)
        musicGain.connect(musicFilter)
        musicFilter.connect(context.destination)
      }
      unlocked = true
      if (context.state !== 'running') void context.resume().catch(() => {})
      applyLevels()
      for (const url of Object.values(files)) void decode(url)
      void decode(gotBunnyUrl)
      void startMusic()
    } catch (error) { console.warn('Bunoku Web Audio unavailable', error) }
  }
  function visibility() {
    if (!context) return
    if (document.hidden) { stopEffects(); void context.suspend().catch(() => {}) }
    else if (unlocked) {
      void context.resume().then(() => { applyLevels(); void startMusic() }).catch(() => {})
    }
  }
  function button(event: MouseEvent) {
    const target = (event.target as Element).closest?.('button')
    if (!target || target.disabled || target.closest('.tutorial-practice')) return
    if (target.matches('.level-tool-hint,.level-tool-undo,.level-tool-restart,.home-daily') || target.closest('.result-buttons')) return
    playCue(target.matches('.hud-settings') ? 'settings' : target.matches('.hud-back') ? 'back' : 'button')
  }
  document.addEventListener('pointerdown', unlock, true)
  document.addEventListener('keydown', unlock, true)
  document.addEventListener('click', button, true)
  document.addEventListener('visibilitychange', visibility)
  return () => {
    running = false
    document.removeEventListener('pointerdown', unlock, true)
    document.removeEventListener('keydown', unlock, true)
    document.removeEventListener('click', button, true)
    document.removeEventListener('visibilitychange', visibility)
    stopEffects()
    if (musicSource) { musicSource.stop(); musicSource.disconnect(); musicSource = undefined }
  }
}

if (import.meta.hot) import.meta.hot.dispose(() => {
  running = false
  stopEffects()
  if (context) void context.close().catch(() => {})
})
