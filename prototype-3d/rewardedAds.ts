import type { RewardKind, createAllowances } from '../src/game/allowances.ts'

export type RewardedResult = 'completed' | 'skipped' | 'unavailable' | 'failed'
export type RewardedProvider = (kind: RewardKind, onStarted: () => void) => Promise<RewardedResult>

let provider: RewardedProvider | undefined
let requesting = false

// Future platform entry points may connect an adapter. No SDK is loaded here.
export function connectRewardedAds(next: RewardedProvider) {
  provider = next
  return () => { if (provider === next) provider = undefined }
}

export async function requestRewardedAd(kind: RewardKind, onStarted: () => void): Promise<RewardedResult> {
  if (requesting || !provider) return 'unavailable'
  requesting = true
  let started = false
  try {
    return await provider(kind, () => {
      if (started) return
      started = true
      onStarted()
    })
  } catch (error) {
    console.warn('Bunoku rewarded ad failed', error)
    return 'failed'
  } finally {
    requesting = false
  }
}

type Allowances = ReturnType<typeof createAllowances>
export function createHelpActions(
  ledger: Allowances,
  request: RewardedProvider,
  setBusy: (value: boolean) => void,
  muteAudio: (value: boolean) => void,
) {
  let pending = false
  let generation = 0
  return {
    get pending() { return pending },
    cancel() {
      generation++
      pending = false
      muteAudio(false)
    },
    async use(kind: RewardKind, canUse: () => boolean, perform: () => void) {
      if (pending || !canUse()) return
      const status = ledger.status()
      if (!status.available) return 'storage'
      const remaining = kind === 'hint' ? status.hintFree + status.hintCredits : status.undoFree + status.undoCredits
      if (remaining > 0) {
        if (!ledger.consume(kind)) return 'storage'
        perform()
        return
      }
      pending = true
      const requestGeneration = ++generation
      setBusy(true)
      let result: RewardedResult = 'failed'
      try {
        result = await request(kind, () => {
          if (generation === requestGeneration && pending) muteAudio(true)
        })
      } catch (error) {
        console.warn('Bunoku help reward failed', error)
      } finally {
        if (generation === requestGeneration) {
          pending = false
          muteAudio(false)
          setBusy(false)
        }
      }
      if (generation !== requestGeneration) return
      if (result !== 'completed') return 'unavailable'
      if (canUse()) perform()
    },
  }
}
