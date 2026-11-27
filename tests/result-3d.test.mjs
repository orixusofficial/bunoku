import test from 'node:test'
import assert from 'node:assert/strict'
import { startLevel, levelReducer, levelOne, restoreDailyLevel } from '../prototype-3d/levelOne.ts'
import { create3dLevel } from '../prototype-3d/levels.ts'
import { initialDailyProgress } from '../src/game/dailyState.ts'

function place(game, index) {
  for (const at of [1000, 1100]) {
    game = levelReducer(game, { type: 'tile', index, at })
    game = levelReducer(game, { type: 'release' })
  }
  return game
}

test('actual final discovery creates one PASS and blocks further gameplay events', () => {
  let game = startLevel()
  for (const index of levelOne.solution.slice(0, -1)) {
    game = place(game, index)
    assert.equal(game.outcome, undefined)
  }
  game = place(game, levelOne.solution.at(-1))
  assert.equal(game.outcome, 'pass')
  const finished = game
  game = place(game, 0)
  assert.equal(game, finished)
  assert.equal(game.turn.board.lives, 3)
  assert.equal(game.discoveryEvent, finished.discoveryEvent)
})

test('FAIL requires exactly zero lives, locked mistakes cannot retrigger it, retry resets the same puzzle', () => {
  let game = startLevel()
  const wrong = levelOne.regions.flatMap((_, index) => levelOne.solution.includes(index) ? [] : [index])
  for (let i = 0; i < 3; i++) {
    game = place(game, wrong[i])
    assert.equal(game.turn.board.lives, 2 - i)
    assert.equal(game.outcome, i === 2 ? 'fail' : undefined)
  }
  const failed = game
  assert.equal(place(game, wrong[0]), failed)
  const retry = levelReducer(game, { type: 'restart' })
  assert.equal(retry.puzzle, failed.puzzle)
  assert.equal(retry.outcome, undefined)
  assert.equal(retry.turn.board.lives, 3)
  assert.deepEqual(retry.turn.failed, [])
  assert.deepEqual(retry.history, [])
})

test('completed levels replay through the existing restart path; later levels emit the same outcome', () => {
  for (const puzzle of [levelOne, create3dLevel(2)]) {
    let game = startLevel(puzzle)
    for (const cell of puzzle.solution) game = place(game, cell)
    assert.equal(game.outcome, 'pass')
    const replay = levelReducer(game, { type: 'restart' })
    assert.equal(replay.puzzle, puzzle)
    assert.deepEqual(replay.turn.board.cells, Array(puzzle.size ** 2).fill('empty'))
    assert.equal(replay.outcome, undefined)
    assert.equal(levelReducer(game, { type: 'undo' }).outcome, undefined)
  }
})

test('terminal Daily restoration reads the saved outcome without creating discovery events', () => {
  const puzzle = { ...create3dLevel(10), daily: true }
  const saved = initialDailyProgress(puzzle)
  saved.board.lives = 0
  saved.finished = true
  const failed = restoreDailyLevel(saved)
  assert.equal(failed.outcome, 'fail')
  assert.equal(failed.discoveryEvent, undefined)
  saved.board.lives = 3
  for (const cell of puzzle.solution) saved.board.cells[cell] = 'rabbit'
  const won = restoreDailyLevel(saved)
  assert.equal(won.outcome, 'pass')
  assert.equal(won.discoveryEvent, undefined)
})
