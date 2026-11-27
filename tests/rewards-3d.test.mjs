import test from 'node:test'
import assert from 'node:assert/strict'
import { createAllowances } from '../src/game/allowances.ts'
import { createHelpActions, connectRewardedAds, requestRewardedAd } from '../prototype-3d/rewardedAds.ts'
import { levelReducer, startLevel } from '../prototype-3d/levelOne.ts'

function fixture(result = 'unavailable') {
  const data = new Map()
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
  const ledger = createAllowances(() => storage)
  let game = startLevel(), requests = [], pauses = [], mutes = []
  const request = async (kind, started) => { requests.push(kind); started(); return result }
  const help = createHelpActions(ledger, request, value => pauses.push(value), value => mutes.push(value))
  function use(kind) {
    const canUse = () => {
      const next = levelReducer(game, { type: kind })
      return kind === 'hint' ? next.hintRun !== game.hintRun : next.history.length < game.history.length
    }
    return help.use(kind, canUse, () => { game = levelReducer(game, { type: kind }) })
  }
  function mark(index) {
    game = levelReducer(game, { type: 'tile', index, at: 1000 })
    game = levelReducer(game, { type: 'endTap' })
  }
  return { ledger, help, use, mark, requests, pauses, mutes, storage, get game() { return game } }
}

for (const kind of ['hint', 'undo']) {
  test(kind + ': five persistent free uses, then an ad is required', async () => {
    const f = fixture()
    for (let i = 0; i < 5; i++) {
      if (kind === 'undo') f.mark(i)
      await f.use(kind)
      assert.equal(f.ledger.status()[kind + 'Free'], 4 - i)
    }
    if (kind === 'undo') f.mark(7)
    const before = f.game
    await f.use(kind)
    assert.deepEqual(f.requests, [kind])
    assert.equal(f.game, before)
    const refreshed = createAllowances(() => f.storage)
    assert.equal(refreshed.status()[kind + 'Free'], 0)
    assert.equal(refreshed.status()[kind === 'hint' ? 'undoFree' : 'hintFree'], 5)
  })
  test(kind + ': completed ad immediately performs exactly one existing action', async () => {
    const f = fixture('completed')
    for (let i = 0; i < 5; i++) f.ledger.consume(kind)
    if (kind === 'undo') f.mark(3)
    const before = f.game
    await f.use(kind)
    assert.deepEqual(f.requests, [kind])
    if (kind === 'hint') assert.equal(f.game.hintRun, 1)
    else assert.equal(f.game.history.length, before.history.length - 1)
    assert.equal(f.ledger.status()[kind + 'Credits'], 0)
    assert.equal(f.ledger.status()[kind + 'Free'], 0)
    assert.deepEqual(f.pauses, [true, false])
    assert.deepEqual(f.mutes, [true, false])
  })
  for (const result of ['failed', 'skipped', 'unavailable']) {
    test(kind + ': ' + result + ' grants no action or balance', async () => {
      const f = fixture(result)
      for (let i = 0; i < 5; i++) f.ledger.consume(kind)
      if (kind === 'undo') f.mark(1)
      const before = f.game
      assert.equal(await f.use(kind), 'unavailable')
      assert.equal(f.game, before)
      assert.equal(f.ledger.status()[kind + 'Credits'], 0)
      assert.equal(f.help.pending, false)
      assert.equal(f.mutes.at(-1), false)
    })
  }
}

test('duplicate clicks and provider completion calls perform one action, and cancellation grants nothing', async () => {
  const f = fixture()
  for (let i = 0; i < 5; i++) f.ledger.consume('hint')
  let finish, calls = 0, actions = 0
  const help = createHelpActions(f.ledger, () => {
    calls++
    return new Promise(resolve => { finish = resolve })
  }, () => {}, () => {})
  const first = help.use('hint', () => true, () => actions++)
  await help.use('undo', () => true, () => actions++)
  await help.use('hint', () => true, () => actions++)
  assert.equal(calls, 1)
  finish('completed'); finish('completed')
  await first
  assert.equal(actions, 1)
  const cancelled = help.use('hint', () => true, () => actions++)
  help.cancel()
  finish('completed')
  await cancelled
  assert.equal(actions, 1)
})

test('invalid Undo does not spend a use or request an ad', async () => {
  const f = fixture('completed')
  await f.use('undo')
  assert.equal(f.ledger.status().undoFree, 5)
  assert.deepEqual(f.requests, [])
})

test('neutral interface defaults to unavailable, serializes requests and handles provider errors', async () => {
  assert.equal(await requestRewardedAd('hint', () => {}), 'unavailable')
  let resolve, starts = 0
  const disconnect = connectRewardedAds(async (kind, started) => {
    assert.equal(kind, 'hint')
    started(); started()
    return new Promise(done => { resolve = done })
  })
  const first = requestRewardedAd('hint', () => starts++)
  assert.equal(await requestRewardedAd('undo', () => {}), 'unavailable')
  resolve('completed'); resolve('completed')
  assert.equal(await first, 'completed')
  assert.equal(starts, 1)
  disconnect()
  const remove = connectRewardedAds(async () => { throw Error('Unavailable test provider') })
  assert.equal(await requestRewardedAd('undo', () => {}), 'failed')
  remove()
})
