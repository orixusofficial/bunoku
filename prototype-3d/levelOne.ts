import { attemptPlacement, createInitialState, findHint, isComplete, type BoardState, type PuzzleDefinition } from '../src/game/puzzle.ts'
import { previews } from './mockPuzzles.ts'
import type { DailyProgress } from '../src/game/dailyState.ts'

// This verified fixture has a unique solution and a full deduction path.
export const levelOne = previews[4].puzzle

type Turn = { board: BoardState; failed: number[]; message: string; combo: number }
type Stroke = { index: number; at: number; mode: 'mark' | 'empty'; phase: 'press' | 'drag' | 'tap'; double: boolean }
export type DiscoveryEvent = { id: number; index: number; count: number }
export type LevelOutcome = 'pass' | 'fail'
type Game = { puzzle: PuzzleDefinition; turn: Turn; history: Turn[]; discovered: number[]; outcome?: LevelOutcome; discoveryEvent?: DiscoveryEvent; comboEvent?: { id: number; count: number }; hintCell?: number; hintRun?: number; stroke?: Stroke }
export type BoardGesture = { type: 'tile'; index: number; at: number } | { type: 'drag'; indices: number[] } | { type: 'release' | 'endTap' }
export type LevelAction = BoardGesture | { type: 'undo' | 'restart' | 'hint' }

export function startLevel(puzzle = levelOne): Game {
  return { puzzle, turn: { board: createInitialState(puzzle), failed: [], message: '', combo: 0 }, history: [], discovered: [] }
}

export function puzzleOutcome(puzzle: PuzzleDefinition, board: BoardState): LevelOutcome | undefined {
  if (board.lives === 0) return 'fail'
  if (isComplete(puzzle, board.cells)) return 'pass'
}

export type ComboDailyProgress = DailyProgress & { comboHistory?: number[]; discovered?: number[] }

export function restoreDailyLevel(saved: ComboDailyProgress): Game {
  let combo = 0
  let previous = createInitialState(saved.puzzle)
  const streaks = Array.isArray(saved.comboHistory) && saved.comboHistory.length === saved.history.length &&
    saved.comboHistory.every((count) => Number.isSafeInteger(count) && count >= 0) ? saved.comboHistory : undefined
  const discovered = Array.isArray(saved.discovered) && saved.discovered.every((index) => saved.puzzle.solution.includes(index)) ? saved.discovered : undefined
  const turns = [...saved.history, saved.board].map((board, index) => {
    if (board.lives < previous.lives) combo = 0
    else combo += board.cells.filter((cell, i) => cell === 'rabbit' && previous.cells[i] !== 'rabbit').length
    previous = board
    const last = index === saved.history.length
    return { board, combo: last ? saved.combo : streaks?.[index] ?? combo, message: '',
      failed: (last ? saved.failures : saved.failureHistory[index]).map((failure) => failure.index) }
  })
  return { ...startLevel(saved.puzzle), turn: turns[turns.length - 1], history: turns.slice(0, -1),
    outcome: puzzleOutcome(saved.puzzle, saved.board),
    hintCell: saved.hintCell ?? undefined,
    discovered: discovered ?? [...new Set(turns.flatMap((turn) => turn.board.cells.flatMap((cell, index) => cell === 'rabbit' ? [index] : [])))] }
}

export function levelReducer(game: Game, action: LevelAction): Game {
  const { puzzle, turn, history, stroke } = game
  if (action.type === 'restart') return startLevel(puzzle)
  const settled = stroke ? { ...game, stroke: undefined } : game
  if (action.type === 'endTap') return settled
  if (action.type === 'undo') {
    const previous = history.at(-1)
    return previous ? { ...settled, turn: previous, history: history.slice(0, -1), outcome: puzzleOutcome(puzzle, previous.board) } : settled
  }
  if (game.outcome) return settled
  if (action.type === 'hint') {
    if (turn.board.lives === 0 || isComplete(puzzle, turn.board.cells)) return settled
    const index = findHint(puzzle, turn.board.cells, turn.failed)
    return index === null || turn.failed.includes(index) ? settled : { ...settled, hintCell: index, hintRun: (game.hintRun ?? 0) + 1 }
  }
  if (action.type === 'release') {
    if (stroke?.phase !== 'press') return settled
    if (!stroke.double) return { ...game, stroke: { ...stroke, phase: 'tap' } }
    // Only a released tap can place a rabbit. Collapse both presses into a single Undo entry.
    const beforeTap = history[history.length - 2]
    const result = attemptPlacement(puzzle, beforeTap.board, stroke.index)
    const placed = { ...settled, history: history.slice(0, -1) }
    if (result.accepted) {
      const combo = beforeTap.combo + 1
      const fresh = !game.discovered.includes(stroke.index)
      return { ...placed,
        outcome: puzzleOutcome(puzzle, result.state),
        discovered: fresh ? [...game.discovered, stroke.index] : game.discovered,
        discoveryEvent: fresh ? { id: (game.discoveryEvent?.id ?? 0) + 1, index: stroke.index, count: combo } : game.discoveryEvent,
        comboEvent: fresh && combo >= 2 ? { id: (game.comboEvent?.id ?? 0) + 1, count: combo } : game.comboEvent,
        turn: { ...beforeTap, board: result.state, message: 'Bunny found! ✨', combo } }
    }
    if (result.mistake) {
      result.state.cells[stroke.index] = 'empty'
      return {
        ...placed,
        outcome: puzzleOutcome(puzzle, result.state),
        turn: { board: result.state, failed: [...beforeTap.failed, stroke.index], message: 'Oops! That tile is locked and cost one carrot.', combo: 0 },
      }
    }
    return settled
  }

  if (action.type === 'drag') {
    if (!stroke || stroke.phase === 'tap') return game
    let cells = turn.board.cells
    const source = stroke.mode === 'mark' ? 'empty' : 'mark'
    for (const index of action.indices) {
      if (cells[index] !== source || turn.failed.includes(index)) continue
      if (cells === turn.board.cells) cells = [...cells]
      cells[index] = stroke.mode
    }
    if (cells === turn.board.cells && stroke.phase === 'drag') return game
    const nextTurn = cells === turn.board.cells ? turn : { ...turn, board: { ...turn.board, cells } }
    return { ...game, stroke: { ...stroke, phase: 'drag' }, turn: nextTurn }
  }

  if (action.type !== 'tile') return settled
  const { index, at } = action
  const tapped = settled.hintCell === undefined ? settled : { ...settled, hintCell: undefined }
  const cell = turn.board.cells[index]
  if (turn.board.lives === 0 || isComplete(puzzle, turn.board.cells) || turn.failed.includes(index)) return tapped
  if (cell !== 'empty' && cell !== 'mark') return tapped

  const mode = cell === 'empty' ? 'mark' : 'empty'
  const double = stroke?.phase === 'tap' && stroke.index === index && at - stroke.at <= 320
  const cells = [...turn.board.cells]
  cells[index] = mode
  return { ...tapped, turn: { ...turn, board: { ...turn.board, cells }, message: '' }, history: [...history, turn], stroke: { index, at, mode, phase: 'press', double } }
}
