import { attemptPlacement, createInitialState } from '../src/game/puzzle.ts'
import { levelOne, type BoardGesture } from './levelOne.ts'

// Reflect the verified Level 1 fixture. Its practice rabbits occupy none of the live solution cells.
function reflect(index: number) {
  const size = levelOne.size
  return Math.floor(index / size) * size + size - 1 - index % size
}

export const practicePuzzle = {
  ...levelOne,
  regions: levelOne.regions.map((_, index) => levelOne.regions[reflect(index)]),
  solution: levelOne.solution.map(reflect),
}
const bunnyTile = practicePuzzle.solution[0]
const pawTile = bunnyTile + 1
export const practiceTargets = { 1: bunnyTile, 2: pawTile } as const
export type PracticeStep = keyof typeof practiceTargets

type Practice = {
  step: PracticeStep
  board: ReturnType<typeof createInitialState>
  tap?: { at: number; released: boolean; double: boolean }
  complete: boolean
}

export function startPractice(step: PracticeStep): Practice {
  const board = createInitialState(practicePuzzle)
  if (step === 2) board.cells[bunnyTile] = 'rabbit'
  return { step, board, complete: false }
}

export function practiceReducer(state: Practice, action: BoardGesture): Practice {
  if (state.complete) return state
  const { step, tap } = state
  const index = practiceTargets[step]
  if (action.type === 'tile' && action.index === index) {
    const double = !!tap?.released && action.at - tap.at <= 320
    return { ...state, tap: { at: action.at, released: false, double } }
  }
  if (action.type === 'release' && tap && !tap.released) {
    if (step === 2) {
      const cells = [...state.board.cells]
      cells[index] = 'mark'
      return { ...state, board: { ...state.board, cells }, complete: true, tap: undefined }
    }
    if (tap.double) {
      const placed = attemptPlacement(practicePuzzle, state.board, index)
      if (placed.accepted) return { ...state, board: placed.state, complete: true, tap: undefined }
    }
    return { ...state, tap: { ...tap, released: true } }
  }
  return tap ? { ...state, tap: undefined } : state
}
