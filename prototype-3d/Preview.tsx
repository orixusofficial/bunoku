import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { isComplete, type PuzzleDefinition } from '../src/game/puzzle.ts'
import { loadNormalLevel, saveNormalLevel } from '../src/game/levels.ts'
import { saveTutorialComplete, tutorialComplete } from '../src/game/tutorial.ts'
import { BoardScene } from './BoardScene.tsx'
import { HudIcon } from './HudIcon.tsx'
import { levelOne, levelReducer, restoreDailyLevel, startLevel, type ComboDailyProgress, type DiscoveryEvent, type LevelAction } from './levelOne.ts'
import { previews } from './mockPuzzles.ts'
import { RabbitFace } from './Rabbit.tsx'
import { Tutorial } from './Tutorial.tsx'
import { Home } from './Home.tsx'
import { useAllowances } from '../src/useAllowances.ts'
import { createHelpActions, requestRewardedAd } from './rewardedAds.ts'
import { allowances } from '../src/game/allowances.ts'
import { initialDailyProgress } from '../src/game/dailyState.ts'
import { cancelDiscoveryAudio, discoverySound, initializeLevelAudio, playCue, setAudioScene, setRewardAudioMuted } from './levelAudio.ts'
import { Settings } from './Settings.tsx'
import { ComboNotice } from './ComboNotice.tsx'
import { GameResult } from './GameResult.tsx'
import { CanvasBoundary, Unavailable } from './CanvasBoundary.tsx'
import { t, useLanguage } from '../src/i18n.ts'

const BunnyCounterIcon = memo(function BunnyCounterIcon() {
  return <div className="hud-bunny" aria-hidden="true">
    <Canvas orthographic frameloop="demand" dpr={[1, 1.5]} camera={{ position: [0, 12, 5.5], zoom: 27 }}>
      <hemisphereLight args={['#fffaf3', '#d6d0e2', 1.85]} />
      <directionalLight position={[-4, 10, 3]} color="#fff4e1" intensity={2.05} />
      <group position={[0, -0.35, -0.13]}><RabbitFace /></group>
    </Canvas>
  </div>
})

function HelpBalance({ count }: { count: number }) {
  return <span className="help-balance" aria-label={count > 0 ? String(count) : t('Watch a video')}>
    {count > 0 ? count : <svg viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="1" y="1" width="22" height="16" rx="4" /><path d="m10 5 6 4-6 4Z" fill="currentColor" stroke="none" /></svg>}
  </span>
}

function LevelGame({ puzzle, active, unlocked, back, advance, complete, animateSymbols, setAnimateSymbols, dailySave }: {
  puzzle: PuzzleDefinition
  active: boolean
  unlocked: number
  back: () => void
  advance: (level: number) => void
  complete: (level: number) => void
  animateSymbols: boolean
  setAnimateSymbols: (value: boolean) => void
  dailySave?: ComboDailyProgress
}) {
  const { level, size } = puzzle
  useLanguage()
  const [tutorialOpen, setTutorialOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [rewardPending, setRewardPending] = useState(false)
  const [rewardMessage, setRewardMessage] = useState('')
  const balance = useAllowances()
  const [helpActions] = useState(() => createHelpActions(allowances, requestRewardedAd, setRewardPending, setRewardAudioMuted))
  useEffect(() => () => helpActions.cancel(), [helpActions])
  const blocked = settingsOpen || tutorialOpen
  const [game, setGame] = useState(() => dailySave ? restoreDailyLevel(dailySave) : startLevel(puzzle))
  const [comboNotice, setComboNotice] = useState<{ id: number; count: number }>()
  const dismissCombo = useCallback(() => setComboNotice(undefined), [])
  const [discoveries, setDiscoveries] = useState<DiscoveryEvent[]>([])
  const dismissDiscovery = useCallback((id?: number) => setDiscoveries((events) => id === undefined ? [] : events.filter((event) => event.id !== id)), [])
  const currentGame = useRef(game)
  const resultSound = useRef<{ pause: () => void }>(undefined)
  useEffect(() => () => { cancelDiscoveryAudio(); resultSound.current?.pause() }, [])

  const dispatch = useCallback((action: LevelAction) => {
    if (helpActions.pending || (blocked && action.type !== 'endTap')) return
    const before = currentGame.current
    const next = levelReducer(before, action)
    if (before === next) return
    currentGame.current = next
    setGame(next)
    if (dailySave) {
      const failures = (indices: number[]) => indices.map((index) => ({ id: index + 1, index }))
      const saved: ComboDailyProgress = { ...dailySave, board: next.turn.board, history: next.history.map((turn) => turn.board),
        failures: failures(next.turn.failed), failureHistory: next.history.map((turn) => failures(turn.failed)),
        hintCell: next.hintCell ?? null, combo: next.turn.combo, discovered: next.discovered,
        comboHistory: next.history.map((turn) => turn.combo),
        finished: next.turn.board.lives === 0 || isComplete(puzzle, next.turn.board.cells) }
      allowances.saveDaily(saved)
    }

    if (action.type === 'restart') {
      resultSound.current?.pause()
      cancelDiscoveryAudio()
      setDiscoveries([])
      setComboNotice(undefined)
      playCue('restart')
    } else if (action.type === 'undo' && next.turn !== before.turn) {
      cancelDiscoveryAudio()
      setDiscoveries([])
      setComboNotice(undefined)
      playCue('undo')
    } else if (action.type === 'release' && before.stroke?.double && next.turn !== before.turn) {
      if (next.turn.board.lives < before.turn.board.lives) {
        cancelDiscoveryAudio()
        setDiscoveries([])
        setComboNotice(undefined)
        if (next.outcome === 'fail' && before.outcome !== 'fail') {
          resultSound.current = playCue('mistake', () => { resultSound.current = playCue('back') })
        } else playCue('mistake')
      } else {
        const won = isComplete(puzzle, next.turn.board.cells)
        if (next.discoveryEvent !== before.discoveryEvent && next.discoveryEvent) {
          discoverySound(won)
          setDiscoveries((events) => [...events, next.discoveryEvent!])
          if (next.discoveryEvent.count >= 2) setComboNotice(next.discoveryEvent)
        }
        if (won && !puzzle.daily) complete(level)
      }
    } else if ((action.type === 'tile' && !next.stroke?.double) || action.type === 'drag') {
      const changed = next.turn.board.cells.findIndex((cell, index) => cell !== before.turn.board.cells[index])
      if (changed >= 0) playCue(next.turn.board.cells[changed] === 'mark' ? 'paw' : 'remove')
    }
  }, [blocked, complete, dailySave, helpActions, level, puzzle])

  function endTap() {
    dispatch({ type: 'endTap' })
  }

  function restart() {
    dispatch({ type: 'restart' })
  }
  const { board, failed, message } = game.turn
  const { cells } = board
  const won = game.outcome === 'pass'
  const lost = game.outcome === 'fail'
  const rabbitCount = cells.filter((cell) => cell === 'rabbit' || cell === 'given').length
  const hintCell = game.hintCell ?? null

  async function performHelp(kind: 'hint' | 'undo') {
    const canUse = () => {
      if (!active || blocked || currentGame.current.outcome) return false
      const before = currentGame.current
      const next = levelReducer(before, { type: kind })
      return kind === 'hint' ? next.hintRun !== before.hintRun : next.history.length < before.history.length
    }
    setRewardMessage('')
    const result = await helpActions.use(kind, canUse, () => dispatch({ type: kind }))
    if (result) setRewardMessage(result === 'storage' ? t('Please enable browser storage.') : t('The ad is unavailable. You can keep playing.'))
  }

  function closeTutorial() {
    saveTutorialComplete('3d')
    setTutorialOpen(false)
  }

  function returnHome() {
    endTap()
    cancelDiscoveryAudio()
    resultSound.current?.pause()
    playCue('back')
    dismissDiscovery()
    dismissCombo()
    back()
  }

  if (!active) return null

  return (
    <main className="preview level-preview" inert={rewardPending} aria-busy={rewardPending}>
      <header className="level-hud">
        <button className="level-tool hud-nav hud-back" aria-label={t('Main Menu')} onClick={returnHome}><HudIcon kind="back" /></button>
        <h1 className="hud-brand" aria-label="Bunoku">{[...'BUNOKU'].map((letter, index) => <span key={index} aria-hidden="true">{letter}</span>)}</h1>
        <Settings animate={animateSymbols} setAnimate={setAnimateSymbols}
          onOpenChange={(open) => { if (open) endTap(); setSettingsOpen(open) }}
          replay={() => { endTap(); setTutorialOpen(true) }} />
        <div className="level-summary">
          <strong>{puzzle.daily ? t('Daily Puzzle') : t('Level {level}', { level })}</strong>
          <div className="level-count" aria-live="polite">
            <div className="hud-count-item"><CanvasBoundary decorative><BunnyCounterIcon /></CanvasBoundary>{rabbitCount}/{puzzle.rabbitCount}<span className="level-sr-only"> bunnies</span></div>
            <span><HudIcon kind="carrot" />{board.lives}<span className="level-sr-only"> carrots</span></span>
          </div>
        </div>
        <div className="combo-slot">
          {comboNotice && <ComboNotice key={comboNotice.id} count={comboNotice.count} animate={animateSymbols}
            dismiss={dismissCombo} />}
        </div>
        <p className="level-sr-only level-feedback" role="status">{hintCell === null ? message : `Hint: row ${Math.floor(hintCell / puzzle.size) + 1}, column ${hintCell % puzzle.size + 1}.`}</p>
      </header>
      <section className="stage stage-playable" aria-label={`${size} by ${size} Bunoku board`}>
        {!tutorialOpen && <CanvasBoundary>
          <Canvas
            orthographic
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ powerPreference: 'low-power' }}
            shadows="percentage"
            fallback={<Unavailable />}
          >
            <BoardScene puzzle={puzzle} cells={cells} failed={failed} hintCell={hintCell} hintRun={game.hintRun} animateSymbols={animateSymbols}
              discoveries={discoveries} onDiscoveryEnd={dismissDiscovery}
              onGesture={!blocked && !rewardPending && !won && !lost ? dispatch : undefined} />
          </Canvas>
        </CanvasBoundary>}
      </section>
      <section className="level-actions" aria-label={`Level ${level} controls`}>
          <button className="level-tool level-tool-hint" onClick={() => { void performHelp('hint') }} disabled={blocked || won || lost}><HudIcon kind="hint" /><span>{t('Hint')}</span><HelpBalance count={balance.hintFree + balance.hintCredits} /></button>
          <button className="level-tool level-tool-undo" disabled={blocked || won || lost || !game.history.length} onClick={() => { void performHelp('undo') }}><HudIcon kind="undo" /><span>{t('Undo')}</span><HelpBalance count={balance.undoFree + balance.undoCredits} /></button>
          <button className="level-tool level-tool-restart" disabled={blocked || !!puzzle.daily || won} onClick={restart}><HudIcon kind="restart" /><span>{t('Restart')}</span></button>
      </section>
      {rewardMessage && <p className="help-notice" role="status">{rewardMessage}</p>}
      {game.outcome && <GameResult outcome={game.outcome} remaining={puzzle.rabbitCount - rabbitCount} daily={!!puzzle.daily}
        animate={animateSymbols} next={() => advance(Math.max(level + 1, unlocked))} restart={restart} home={returnHome} />}
      {tutorialOpen && <Tutorial close={closeTutorial} animate={animateSymbols} />}
    </main>
  )
}

export function Preview() {
  const [demo, setDemo] = useState(() => new URLSearchParams(window.location.search).get('size') === '9')
  const [selecting, setSelecting] = useState(true)
  const [startedNormal, setStartedNormal] = useState(false)
  const [mode, setMode] = useState<'normal' | 'daily'>('normal')
  const [dailySave, setDailySave] = useState<ComboDailyProgress>()
  const [help, setHelp] = useState(false)
  const [unlocked, setUnlocked] = useState(() => loadNormalLevel(undefined, '3d'))
  const [puzzle, setPuzzle] = useState<PuzzleDefinition>(levelOne)
  const [loading, setLoading] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [animateSymbols, setAnimationState] = useState(() => {
    try { return localStorage.getItem('bunoku.3d.animationsEnabled') !== 'false' } catch { return true }
  })
  function setAnimateSymbols(enabled: boolean) {
    setAnimationState(enabled)
    try { localStorage.setItem('bunoku.3d.animationsEnabled', String(enabled)) } catch { /* Keep this session's choice. */ }
  }
  const request = useRef<() => void>(undefined)
  useEffect(() => () => request.current?.(), [])
  useEffect(initializeLevelAudio, [])
  useEffect(() => { setAudioScene(!selecting) }, [selecting])

  const complete = useCallback((level: number) => {
    const next = Math.min(Number.MAX_SAFE_INTEGER, level + 1)
    saveNormalLevel(next, undefined, '3d')
    setUnlocked((current) => Math.max(current, next))
  }, [])

  function openLevel(level: number) {
    if (level !== unlocked || request.current) return
    if (level === 1 && !tutorialComplete('3d')) setHelp(true)
    setStartedNormal(true)
    setMode('normal')
    setError('')
    playCue('button')
    if (level === puzzle.level) {
      setSelecting(false)
      return
    }
    if (level === 1) {
      setPuzzle(levelOne)
      setSelecting(false)
      return
    }
    setSelecting(true)
    setLoading(level)
    try {
      const worker = new Worker(new URL('./level.worker.ts', import.meta.url), { type: 'module' })
      const timer = window.setTimeout(() => finish(undefined, 'Preparing the puzzle took too long. Try again.'), 10_000)
      const dispose = () => {
        window.clearTimeout(timer)
        worker.terminate()
        request.current = undefined
      }
      request.current = dispose
      function finish(next?: PuzzleDefinition, failure?: string) {
        dispose()
        setLoading(null)
        if (!next || next.level !== level) {
          setError(failure ?? 'This puzzle couldn’t be prepared. Try again.')
          return
        }
        setPuzzle(next)
        setSelecting(false)
      }
      worker.onmessage = ({ data }) => finish(data.puzzle, data.error)
      worker.onerror = () => finish()
      worker.onmessageerror = () => finish()
      worker.postMessage(level)
    } catch {
      request.current?.()
      setLoading(null)
      setError('This puzzle couldn’t be prepared. Try again.')
    }
  }

  function openDaily() {
    if (request.current) return
    setError('')
    const saved = allowances.dailyAttempt()
    if (saved && !saved.finished) {
      setDailySave(saved)
      setMode('daily')
      setSelecting(false)
      playCue('daily')
      return
    }
    if (Math.max(unlocked, loadNormalLevel()) <= 10) { setError('Complete Level 10 to unlock Daily Puzzle.'); return }
    if (allowances.status().dailyRemaining > 0) { setError('Your next Daily Puzzle will be ready after the 24-hour cooldown.'); return }
    setLoading(0)
    try {
      const worker = new Worker(new URL('./level.worker.ts', import.meta.url), { type: 'module' })
      const timer = window.setTimeout(() => finish(undefined, 'Preparing Daily Puzzle took too long. Please try again.'), 10000)
      request.current = () => { clearTimeout(timer); worker.terminate(); request.current = undefined }
      function finish(next?: PuzzleDefinition, failure?: string) {
        request.current?.()
        setLoading(null)
        if (!next?.daily) { setError(failure ?? 'Daily Puzzle couldn’t be prepared. Please try again.'); return }
        if (!allowances.startDaily(Math.max(unlocked, loadNormalLevel()) - 1, initialDailyProgress(next))) {
          setError('Daily Puzzle couldn’t be saved or is still on cooldown. Please try again later.')
          return
        }
        const attempt = allowances.dailyAttempt()
        if (!attempt) { setError('Your Daily Puzzle couldn’t be restored. Please try again.'); return }
        setDailySave(attempt)
        setMode('daily')
        setSelecting(false)
        playCue('daily')
      }
      worker.onmessage = ({ data }) => finish(data.puzzle, data.error)
      worker.onerror = () => finish()
      worker.onmessageerror = () => finish()
      worker.postMessage('daily')
    } catch {
      request.current?.()
      setLoading(null)
      setError('Daily Puzzle couldn’t be prepared. Please try again.')
    }
  }

  if (demo) return <main className="preview">
    <header className="preview-header">
      <div className="preview-heading"><h1>Bunoku</h1><p>3D Board Preview</p></div>
      <button className="level-button" onClick={() => setDemo(false)}>Let’s Play!</button>
    </header>
    <section className="stage" aria-label="9 by 9 Bunoku preview">
      <CanvasBoundary><Canvas orthographic frameloop="demand" dpr={[1, 1.5]} gl={{ powerPreference: 'low-power' }} shadows="percentage" fallback={<Unavailable />}>
        <BoardScene {...previews[9]} />
      </Canvas></CanvasBoundary>
    </section>
  </main>

  return <>
    {selecting && <Home play={() => openLevel(unlocked)} daily={openDaily} dailyUnlocked={Math.max(unlocked, loadNormalLevel()) > 10} tutorial={() => setHelp(true)}
      animate={animateSymbols} setAnimate={setAnimateSymbols} loading={loading !== null} error={error} />}
    {startedNormal && <LevelGame key={puzzle.level} puzzle={puzzle} active={!selecting && mode === 'normal' && !help} unlocked={unlocked} back={() => setSelecting(true)}
      advance={openLevel} complete={complete} animateSymbols={animateSymbols} setAnimateSymbols={setAnimateSymbols} />}
    {dailySave && <LevelGame key={dailySave.started} puzzle={dailySave.puzzle} dailySave={dailySave} active={!selecting && mode === 'daily'}
      unlocked={unlocked} back={() => setSelecting(true)} advance={openLevel} complete={complete}
      animateSymbols={animateSymbols} setAnimateSymbols={setAnimateSymbols} />}
    {help && <Tutorial close={() => { saveTutorialComplete('3d'); setHelp(false) }} animate={animateSymbols} />}
  </>
}

