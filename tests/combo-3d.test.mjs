import assert from 'node:assert/strict'
import test from 'node:test'
import { create3dLevel } from '../prototype-3d/levels.ts'
import { startLevel, levelReducer, restoreDailyLevel } from '../prototype-3d/levelOne.ts'
import { initialDailyProgress } from '../src/game/dailyState.ts'

const puzzle = create3dLevel(10)
function discover(game, index) {
  for (const at of [1000, 1100]) {
    game = levelReducer(game, { type: 'tile', index, at })
    game = levelReducer(game, { type: 'release' })
  }
  return game
}

test('real discoveries produce single, double, triple, perfect and continued perfect streaks', () => {
  let game = startLevel(puzzle)
  for (let i = 0; i < 5; i++) {
    const before = game
    game = discover(game, puzzle.solution[i])
    assert.equal(game.turn.combo, i + 1)
    assert.equal(game.discoveryEvent.index, puzzle.solution[i])
    assert.equal(game.discoveryEvent.count, i + 1)
    assert.equal(game.discoveryEvent.id, i + 1)
    if (i === 0) assert.equal(game.comboEvent, undefined)
    else {
      assert.notEqual(game.comboEvent, before.comboEvent)
      assert.equal(game.comboEvent.count, i + 1)
      assert.equal(game.comboEvent.id, i)
    }
    const repeated = discover(game, puzzle.solution[i])
    assert.equal(repeated.turn.combo, i + 1)
    assert.equal(repeated.comboEvent, game.comboEvent)
    assert.equal(repeated.discoveryEvent, game.discoveryEvent)
  }
})

test('mistakes reset streak; Undo restores it; paws and Hint do not change it', () => {
  let game = discover(discover(startLevel(puzzle), puzzle.solution[0]), puzzle.solution[1])
  const wrong = puzzle.regions.findIndex((_, index) => !puzzle.solution.includes(index))
  const failed = discover(game, wrong)
  assert.equal(failed.turn.combo, 0)
  assert.equal(failed.turn.board.lives, 2)
  assert.equal(failed.comboEvent, game.comboEvent)
  const afterMistake = discover(failed, puzzle.solution[2])
  assert.equal(afterMistake.turn.combo, 1)
  assert.equal(afterMistake.comboEvent, failed.comboEvent)
  const undone = levelReducer(failed, { type: 'undo' })
  assert.equal(undone.turn.combo, 2)
  assert.deepEqual(undone.turn, game.turn)
  game = levelReducer(undone, { type: 'hint' })
  game = levelReducer(game, { type: 'tile', index: wrong, at: 2000 })
  game = levelReducer(game, { type: 'release' })
  assert.equal(game.turn.combo, 2)
})

test('Undo and re-placement restore counts without replaying an old combo event', () => {
  let game = startLevel(puzzle)
  for (const cell of puzzle.solution.slice(0, 3)) game = discover(game, cell)
  const celebrated = game.comboEvent
  game = levelReducer(game, { type: 'undo' })
  assert.equal(game.turn.combo, 2)
  game = discover(game, puzzle.solution[2])
  assert.equal(game.turn.combo, 3)
  assert.equal(game.comboEvent, celebrated)
  const discovery = game.discoveryEvent
  game = levelReducer(game, { type: 'undo' })
  game = discover(game, puzzle.solution[2])
  assert.equal(game.discoveryEvent, discovery)
  const restarted = levelReducer(game, { type: 'restart' })
  assert.equal(restarted.turn.combo, 0)
  assert.deepEqual(restarted.discovered, [])
  assert.equal(restarted.comboEvent, undefined)
  assert.equal(startLevel(create3dLevel(2)).turn.combo, 0)
})

test('Daily save/reload keeps streak history and remembers already celebrated bunnies', () => {
  let game = startLevel(puzzle)
  for (const cell of puzzle.solution.slice(0, 3)) game = discover(game, cell)
  game = levelReducer(game, { type: 'undo' })
  const failures = (indices) => indices.map((index) => ({ id: index + 1, index }))
  const saved = { ...initialDailyProgress(puzzle), board: game.turn.board, history: game.history.map(t => t.board),
    failures: failures(game.turn.failed), failureHistory: game.history.map(t => failures(t.failed)),
    combo: game.turn.combo, comboHistory: game.history.map(t => t.combo), discovered: game.discovered }
  const restored = restoreDailyLevel(JSON.parse(JSON.stringify(saved)))
  assert.equal(restored.turn.combo, 2)
  assert.equal(discover(restored, puzzle.solution[2]).comboEvent, undefined)
  assert.equal(discover(restored, puzzle.solution[2]).discoveryEvent, undefined)
  assert.equal(levelReducer(restored, { type: 'undo' }).turn.combo, 1)
  assert.equal(discover(discover(restored, puzzle.solution[2]), puzzle.solution[3]).comboEvent.count, 4)
})
