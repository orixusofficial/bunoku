import test from 'node:test'
import assert from 'node:assert/strict'
import { validatePuzzle } from '../src/game/puzzle.ts'
import { startLevel, levelOne } from '../prototype-3d/levelOne.ts'
import { practicePuzzle, practiceReducer, practiceTargets, startPractice } from '../prototype-3d/tutorialPractice.ts'

const release = { type: 'release' }
const press = (state, index, at) => practiceReducer(state, { type: 'tile', index, at })
const tap = (state, index, at) => practiceReducer(press(state, index, at), release)

test('practice uses a valid puzzle without exposing live solution cells', () => {
  assert.equal(validatePuzzle(practicePuzzle), true)
  assert.equal(practicePuzzle.solution.some((index) => levelOne.solution.includes(index)), false)
  assert.notEqual(practiceTargets[1], practiceTargets[2])
})

test('only a valid double tap places the practice bunny, with no cost to the live puzzle', () => {
  const target = practiceTargets[1]
  const live = startLevel()
  const initial = startPractice(1)
  const first = tap(initial, target, 100)
  assert.equal(first.complete, false)
  assert.equal(tap(first, target, 550).complete, false)
  assert.equal(tap(tap(first, target + 1, 150), target, 200).complete, false)
  const dragged = practiceReducer(press(first, target, 200), { type: 'drag', indices: [target + 1] })
  assert.equal(practiceReducer(dragged, release).complete, false)
  const placed = tap(first, target, 200)
  assert.equal(placed.complete, true)
  assert.equal(placed.board.cells[target], 'rabbit')
  assert.equal(placed.board.lives, 3)
  assert.deepEqual(live, startLevel())
})

test('only the practice target accepts a paw, leaving the practice bunny in place', () => {
  const initial = startPractice(2)
  const target = practiceTargets[2]
  assert.equal(tap(initial, target + 1, 100).complete, false)
  const marked = tap(initial, target, 100)
  assert.equal(marked.complete, true)
  assert.equal(marked.board.cells[target], 'mark')
  assert.equal(marked.board.cells[practiceTargets[1]], 'rabbit')
  assert.equal(marked.board.lives, 3)
})
