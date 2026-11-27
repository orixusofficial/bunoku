import assert from 'node:assert/strict'
import test from 'node:test'
import { loadNormalLevel, saveNormalLevel } from '../src/game/levels.ts'
import { countSolutions, isComplete, solveByDeduction, validatePuzzle } from '../src/game/puzzle.ts'
import { levelOne, levelReducer, startLevel } from '../prototype-3d/levelOne.ts'
import { create3dLevel, layoutKey, levelDetails } from '../prototype-3d/levels.ts'

test('3D levels 1–20: exact schedule, reproducible unique solutions and distinct layouts', () => {
  const layouts = new Set()
  for (let level = 1; level <= 20; level++) {
    const puzzle = create3dLevel(level)
    const details = levelDetails(level)
    const expected = level === 1 ? [4, 'Easy'] : level % 10 === 0 ? [9, 'Expert'] : level % 10 === 5 ? [8, 'Hard'] : [6, 'Normal']
    assert.deepEqual([details.size, details.difficulty], expected)
    assert.equal(puzzle.size, details.size)
    assert.equal(puzzle.level, level)
    assert.deepEqual(puzzle, create3dLevel(level))
    assert(validatePuzzle(puzzle))
    assert.equal(countSolutions(puzzle.regions, 2), 1)
    assert(solveByDeduction(puzzle).solved)
    const layout = layoutKey(puzzle.regions, puzzle.size)
    assert(!layouts.has(layout), `Repeated layout at level ${level}`)
    layouts.add(layout)

    let game = startLevel(puzzle)
    for (const cell of puzzle.solution) game = doubleTap(game, cell)
    assert(isComplete(puzzle, game.turn.board.cells))
    assert.equal(game.turn.board.lives, 3)
  }
  assert.equal(create3dLevel(1), levelOne)
})

test('later same-size levels sample more layouts; large level IDs still generate on demand', () => {
  for (const [first, later] of [[2, 22], [5, 25], [10, 30]]) {
    const a = create3dLevel(first)
    const b = create3dLevel(later)
    assert.equal(a.size, b.size)
    assert(b.difficulty.selectionSamples > a.difficulty.selectionSamples)
  }
  for (const level of [10001, 10005, 10010, 2 ** 32 + 4]) {
    const puzzle = create3dLevel(level)
    assert.equal(puzzle.level, level)
    assert(validatePuzzle(puzzle))
    assert.equal(countSolutions(puzzle.regions, 2), 1)
  }
})

test('3D unlock progress uses the existing monotonic save without changing 2D progress', () => {
  const data = new Map()
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
  saveNormalLevel(8, storage)
  assert.equal(loadNormalLevel(storage, '3d'), 1)
  saveNormalLevel(11, storage, '3d')
  saveNormalLevel(2, storage, '3d')
  assert.equal(loadNormalLevel(storage, '3d'), 11)
  assert.equal(loadNormalLevel(storage), 8)
})

function tap(game, index, at) {
  return levelReducer(levelReducer(game, { type: 'tile', index, at }), { type: 'release' })
}

function doubleTap(game, index) {
  return tap(tap(game, index, 100), index, 200)
}

test('9×9 uses the shared Hint, failed tile, Undo and Restart paths', () => {
  const puzzle = create3dLevel(10)
  const initial = startLevel(puzzle)
  const hinted = levelReducer(initial, { type: 'hint' })
  assert(puzzle.solution.includes(hinted.hintCell))
  const wrong = puzzle.regions.findIndex((_, index) => !puzzle.solution.includes(index))
  const marked = tap(hinted, wrong, 0)
  assert.equal(marked.turn.board.cells[wrong], 'mark')
  assert.equal(marked.hintCell, undefined)
  const mistake = doubleTap(levelReducer(marked, { type: 'endTap' }), wrong)
  assert.equal(mistake.turn.board.lives, 2)
  assert.deepEqual(mistake.turn.failed, [wrong])
  assert.deepEqual(levelReducer(mistake, { type: 'undo' }).turn, marked.turn)
  assert.deepEqual(levelReducer(mistake, { type: 'restart' }), initial)
})
