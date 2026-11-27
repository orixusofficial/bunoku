import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as engine from '../src/game/puzzle.ts'
import * as game from '../prototype-3d/levelOne.ts'
import { createHelpActions } from '../prototype-3d/rewardedAds.ts'
import { createAllowances } from '../src/game/allowances.ts'

const source = fs.readFileSync(new URL('../prototype-3d/Preview.tsx', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source.replaceAll('import.meta.url', JSON.stringify(import.meta.url)), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText
let fixtureId = 0

async function fixture({ storage = new Map(), level = 1, daily = false, active = true, homepage = false, adResult = 'unavailable' } = {}) {
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }
  // A new module instance models refreshing, including clearing its in-memory cache.
  const persistence = await import('../src/game/tutorial.ts?entry=' + fixtureId++)
  const ledger = createAllowances(() => globalThis.localStorage)
  const adRequests = []
  const slots = [], effects = []
  let cursor = 0, dirty = false
  const react = {
    memo: component => component,
    useState(initial) {
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], value => {
        slots[index] = typeof value === 'function' ? value(slots[index]) : value
        dirty = true
      }]
    },
    useRef(value) {
      const index = cursor++
      if (!(index in slots)) slots[index] = { current: value }
      return slots[index]
    },
    useCallback: callback => callback,
    useEffect() {},
    useLayoutEffect(callback, dependencies) {
      const index = cursor++
      const previous = slots[index]
      if (!previous || dependencies.some((value, i) => value !== previous[i])) {
        slots[index] = dependencies
        effects.push(callback)
      }
    },
  }
  const components = new Map()
  const component = name => {
    if (!components.has(name)) components.set(name, function Stub() {})
    return components.get(name)
  }
  const req = name => {
    if (name === 'react') return react
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) }
    if (name === '../src/game/tutorial.ts') return persistence
    if (name === '../src/game/puzzle.ts') return engine
    if (name === './levelOne.ts') return game
    if (name === '../src/useAllowances.ts') return { useAllowances: () => ledger.status() }
    if (name === '../src/game/allowances.ts') return { allowances: ledger }
    if (name === './rewardedAds.ts') return { createHelpActions, requestRewardedAd: async kind => { adRequests.push(kind); return adResult } }
    if (name === '../src/game/levels.ts') return { loadNormalLevel: () => level, saveNormalLevel() {} }
    if (name === '../src/i18n.ts') return { useLanguage() {}, t: value => value }
    if (name === './levelAudio.ts') return { playCue() {}, cancelDiscoveryAudio() {}, initializeLevelAudio() {}, setAudioScene() {}, setRewardAudioMuted() {} }
    if (name === './mockPuzzles.ts') return { previews: {} }
    if (name.endsWith('.tsx')) {
      const nameOnly = name.split('/').pop().replace('.tsx', '')
      return { [nameOnly]: component(nameOnly), Unavailable: component('Unavailable') }
    }
    return {}
  }
  const module = { exports: {} }
  vm.runInNewContext('(function(require,module,exports){' + compiled + '\nmodule.exports.LevelGame = LevelGame;})', {
    URLSearchParams, window: { location: { search: '' } },
  })(req, module, module.exports)
  const props = {
    puzzle: { ...game.levelOne, level, daily }, active, unlocked: level,
    back() {}, advance() {}, complete() {}, animateSymbols: false, setAnimateSymbols() {},
  }
  let tree
  function render() {
    do {
      dirty = false
      cursor = 0
      tree = homepage ? module.exports.Preview() : module.exports.LevelGame(props)
      effects.splice(0).forEach(effect => effect())
    } while (dirty)
    return tree
  }
  function find(name, node = tree) {
    if (!node || typeof node !== 'object') return undefined
    if ((node.type === components.get(name) && components.has(name)) || node.type?.name === name) return node
    for (const child of [node.props?.children].flat(Infinity)) {
      if (child === undefined) continue
      const found = find(name, child)
      if (found) return found
    }
  }
  render()
  return { render, find, props, storage, ledger, adRequests }
}

test('first active Level 1 entry opens one tutorial before enabling normal gameplay', async () => {
  const f = await fixture({ homepage: true })
  assert.equal(f.find('Tutorial'), undefined)
  f.find('Home').props.play()
  f.render()
  assert(f.find('Tutorial'))
  for (let i = 0; i < 3; i++) {
    f.render()
    assert(f.find('Tutorial'))
    assert.equal(f.find('LevelGame').props.active, false)
  }
})

test('completion or dismissal persists across refresh and returning entries', async () => {
  for (const exit of ['Finish', 'Skip']) {
    const f = await fixture({ homepage: true })
    f.find('Home').props.play()
    f.render()
    // Both existing tutorial exit buttons call this same close callback.
    f.find('Tutorial').props.close()
    f.render()
    assert.equal(f.find('Tutorial'), undefined, exit)
    assert.equal(f.find('LevelGame').props.active, true)
    assert.equal(f.storage.get('bunoku.3d.level1TutorialComplete'), 'true')
    assert.equal(f.storage.has('bunoku.level1TutorialComplete'), false)
    const refreshed = await fixture({ homepage: true, storage: f.storage })
    refreshed.find('Home').props.play()
    refreshed.render()
    assert.equal(refreshed.find('Tutorial'), undefined)
  }
})

test('later levels and Daily never automatically open the tutorial', async () => {
  for (const level of [2, 3, 5, 10, 20]) {
    const f = await fixture({ level })
    assert.equal(f.find('Tutorial'), undefined)
    assert(f.find('BoardScene'))
  }
  assert.equal((await fixture({ daily: true })).find('Tutorial'), undefined)
})

test('Settings replay remains available on returning Level 1, later levels and Daily', async () => {
  for (const options of [{}, { level: 2 }, { level: 10, daily: true }]) {
    const storage = new Map([['bunoku.3d.level1TutorialComplete', 'true']])
    const f = await fixture({ ...options, storage })
    assert.equal(f.find('Tutorial'), undefined)
    f.find('Settings').props.replay()
    f.render()
    assert(f.find('Tutorial'))
    f.find('Tutorial').props.close()
    f.render()
    assert(f.find('BoardScene'))
  }
})

test('homepage How to Play opens and closes the existing tutorial regardless of completion', async () => {
  const f = await fixture({ homepage: true, storage: new Map([['bunoku.3d.level1TutorialComplete', 'true']]) })
  f.find('Home').props.tutorial()
  f.render()
  assert(f.find('Tutorial'))
  f.find('Tutorial').props.close()
  f.render()
  assert.equal(f.find('Tutorial'), undefined)
  assert(f.find('Home'))
})

function button(tree, className) {
  if (!tree || typeof tree !== 'object') return
  if (tree.type === 'button' && tree.props.className?.split(' ').includes(className)) return tree
  for (const child of [tree.props?.children].flat(Infinity)) {
    const found = button(child, className)
    if (found) return found
  }
}

for (const kind of ['hint', 'undo']) {
  test('3D ' + kind + ' control displays real balances and performs one action after a successful ad', async () => {
    const f = await fixture({ adResult: 'completed' })
    const other = kind === 'hint' ? 'undo' : 'hint'
    const counter = kind => button(f.render(), 'level-tool-' + kind).props.children.at(-1).props.count
    assert.equal(counter(kind), 5)
    for (let i = 0; i < 6; i++) {
      if (kind === 'undo') {
        const gesture = f.find('BoardScene').props.onGesture
        gesture({ type: 'tile', index: i, at: 1000 })
        gesture({ type: 'endTap' })
        f.render()
      }
      const before = f.find('BoardScene').props
      button(f.render(), 'level-tool-' + kind).props.onClick()
      await new Promise(setImmediate)
      f.render()
      const after = f.find('BoardScene').props
      if (kind === 'hint') assert.equal(after.hintRun, (before.hintRun ?? 0) + 1)
      else assert.equal(after.cells[i], 'empty')
      assert.equal(counter(kind), Math.max(0, 4 - i))
      assert.equal(counter(other), 5)
    }
    assert.deepEqual(f.adRequests, [kind])
    const requestCount = f.adRequests.length
    button(f.render(), 'level-tool-restart').props.onClick()
    assert.equal(f.adRequests.length, requestCount, 'Restart never requests an ad')
  })
}
