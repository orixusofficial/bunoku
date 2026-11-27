import { gameStorage } from '../playgama/storage.ts'
const PROGRESS_KEY = 'bunoku.normalLevel'
const PROTOTYPE_PROGRESS_KEY = 'bunoku.3d.normalLevel'
type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>
type ProgressScope = 'game' | '3d'

export function gridForLevel(level: number): number {
  if (!Number.isSafeInteger(level) || level < 1) throw new Error('Invalid Bunoku level')
  if (level === 1) return 4
  if (level % 10 === 0) return 9
  if (level % 10 === 5) return 8
  return 6
}

export function difficultyTier(level: number): number {
  gridForLevel(level)
  return Math.min(4, Math.floor((level - 1) / 10))
}

function progressStorage(scope: ProgressScope) {
  return scope === 'game' && (globalThis.BUNOKU_PLAYGAMA || globalThis.BUNOKU_GAMEDISTRIBUTION) ? gameStorage : globalThis.localStorage
}

export function loadNormalLevel(storage?: ProgressStorage, scope: ProgressScope = 'game'): number {
  try {
    const value = Number((storage ?? progressStorage(scope)).getItem(scope === '3d' ? PROTOTYPE_PROGRESS_KEY : PROGRESS_KEY))
    return Number.isSafeInteger(value) && value > 0 ? value : 1
  } catch { return 1 }
}

export function saveNormalLevel(level: number, storage?: ProgressStorage, scope: ProgressScope = 'game'): void {
  gridForLevel(level)
  try {
    const target = storage ?? progressStorage(scope)
    target.setItem(scope === '3d' ? PROTOTYPE_PROGRESS_KEY : PROGRESS_KEY, String(Math.max(loadNormalLevel(target, scope), level)))
  } catch { /* Gameplay remains usable when browser storage is unavailable. */ }
}
