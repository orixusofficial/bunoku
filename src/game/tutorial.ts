import type { PuzzleDefinition } from './puzzle'
import { conflicts } from './progression.ts'
import { gameStorage } from '../playgama/storage.ts'

export type TutorialStep = 0 | 1 | 2 | 3 | 4 | 5
const KEY = 'bunoku.level1TutorialComplete'
const PROTOTYPE_KEY = 'bunoku.3d.level1TutorialComplete'
const completedThisSession = new Set<string>()
function tutorialStorage(key: string) {
  return key === KEY && (globalThis.BUNOKU_PLAYGAMA || globalThis.BUNOKU_GAMEDISTRIBUTION) ? gameStorage : localStorage
}
export function tutorialComplete(scope: 'game' | '3d' = 'game') {
  const key = scope === '3d' ? PROTOTYPE_KEY : KEY
  if (completedThisSession.has(key)) return true
  try { return tutorialStorage(key).getItem(key) === 'true' } catch { return false }
}
export function saveTutorialComplete(scope: 'game' | '3d' = 'game') {
  const key = scope === '3d' ? PROTOTYPE_KEY : KEY
  completedThisSession.add(key)
  try { tutorialStorage(key).setItem(key, 'true') } catch { /* Keep completion for this session. */ }
}
export function startingTutorialStep(puzzle: PuzzleDefinition, daily: boolean): TutorialStep {
  return !daily && puzzle.level === 1 && puzzle.size === 4 && !tutorialComplete() && tutorialTarget(puzzle) !== undefined ? 1 : 0
}
export function tutorialTarget(puzzle: PuzzleDefinition) {
  return puzzle.solution.find((index) => puzzle.regions[index] === puzzle.startRegion)
}
export function tutorialBlockedCells(puzzle: PuzzleDefinition): number[] {
  const target = tutorialTarget(puzzle)
  return target === undefined ? [] : puzzle.regions.flatMap((_, index) => index !== target && conflicts(puzzle.size, target, index) ? [index] : [])
}
