import { useEffect, useReducer, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import type { CellState } from '../src/game/puzzle.ts'
import { BoardScene, type TileAnchor } from './BoardScene.tsx'
import { HudIcon } from './HudIcon.tsx'
import { candy } from './palette.ts'
import { TileSymbol } from './TileSymbols.tsx'
import { practicePuzzle, practiceReducer, practiceTargets, startPractice, type PracticeStep } from './tutorialPractice.ts'
import './tutorial.css'
import { t, useLanguage } from '../src/i18n.ts'

const headings = [
  'Double tap to place your bunny!',
  'Tap to leave a paw mark!',
  'One rabbit per region',
  'One rabbit per row and column',
  'Rabbits cannot touch',
]

function example(rabbits: readonly number[], marks: readonly number[] = []) {
  return practicePuzzle.regions.map<CellState>((_, index) => rabbits.includes(index) ? 'rabbit' : marks.includes(index) ? 'mark' : 'empty')
}

const rowAndColumn = [1, 5, 8, 9, 10, 11, 13]
const cross = {
  ...practicePuzzle,
  regions: practicePuzzle.regions.map((_, index) => index === 9 ? 3 : index % 4 === 1 ? 1 : Math.floor(index / 4) === 2 ? 2 : 0),
  regionColors: [candy.cream, candy.sky, candy.bubblegum, candy.lavender],
}
const regionExample = example(practicePuzzle.solution)
const crossExample = example([9], rowAndColumn.filter((index) => index !== 9))
const separatedExample = example(practicePuzzle.solution.slice(0, 2))
const touchingExample = example([5, 10])
const touchingTiles = [5, 10]
const practiceLights = { 1: [practiceTargets[1]], 2: [practiceTargets[2]] }
const webGLMessage = <p className="webgl-message">3D preview unavailable. You can still continue.</p>

function PointingGlove({ position }: { position: TileAnchor }) {
  return <span className="tutorial-glove" style={{ left: `${position.left}%`, top: `${position.top}%` }} aria-hidden="true">
    <svg viewBox="0 0 66 84" fill="none">
      <path d="M20 26h29l4 13-4 11-8 6v17c0 10-11 10-12 1l-1-14-4 2-11-11c-4-5-6-11-2-16z" fill="#fff" stroke="#51668c" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M19 40c4-3 7-1 10 4l3 5m7-10c3-2 6-1 8 1" stroke="#d6e2f7" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="15" y="10" width="39" height="22" rx="8" fill="#91ccf4" stroke="#51668c" strokeWidth="2.5" />
      <path d="M22 15h21" stroke="#e5f6ff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="46" cy="22" r="3" fill="#fff" />
    </svg>
  </span>
}

function PracticeBoard({ step, advance, animate }: { step: PracticeStep; advance: () => void; animate: boolean }) {
  const [state, dispatch] = useReducer(practiceReducer, step, startPractice)
  const [position, setPosition] = useState<TileAnchor>()
  useEffect(() => {
    if (!state.complete) return
    const timer = window.setTimeout(advance, animate ? 520 : 280)
    return () => window.clearTimeout(timer)
  }, [state.complete, advance, animate])

  return <div className="tutorial-board tutorial-practice" data-practice-complete={state.complete} aria-label={step === 1 ? 'Practice placing a bunny' : 'Practice leaving a paw mark'}>
    <Canvas orthographic frameloop="demand" dpr={[1, 1.5]} gl={{ powerPreference: 'low-power' }} shadows="percentage" fallback={webGLMessage}>
      <BoardScene puzzle={practicePuzzle} cells={state.board.cells} onGesture={dispatch} litCells={practiceLights[step]}
        anchor={{ index: practiceTargets[step], onPosition: setPosition }} animateSymbols={animate} />
    </Canvas>
    {position && !state.complete && <PointingGlove position={position} />}
  </div>
}

function RuleBoard({ cells, puzzle = practicePuzzle, litCells }: { cells: CellState[]; puzzle?: typeof practicePuzzle; litCells?: number[] }) {
  return <div className="tutorial-board" aria-hidden="true">
    <Canvas orthographic frameloop="demand" dpr={[1, 1.25]} gl={{ powerPreference: 'low-power' }} fallback={webGLMessage}>
      <BoardScene puzzle={puzzle} cells={cells} litCells={litCells} animateSymbols={false} />
    </Canvas>
  </div>
}

function PawExample() {
  return <div className="tutorial-paw-example" aria-hidden="true">
    <Canvas orthographic frameloop="demand" dpr={1} camera={{ position: [0, 3, 1], zoom: 103 }}>
      <hemisphereLight args={['#fffaf3', '#d6d0e2', 2]} />
      <directionalLight position={[-2, 4, 1]} intensity={2} />
      <TileSymbol kind="paw" size={1} animate={false} />
    </Canvas>
  </div>
}

export function Tutorial({ close, animate }: { close: () => void; animate: boolean }) {
  const language = useLanguage()
  const [step, setStep] = useState(1)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  useEffect(() => {
    title.current?.focus()
  }, [step])

  return <dialog className="tutorial-dialog" ref={dialog} aria-labelledby="tutorial-title" onCancel={(event) => event.preventDefault()}
    data-animate={animate} dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
    <div className="tutorial-panel" key={step}>
      <div className="tutorial-progress" role="img" aria-label={t('Step {step} of {total}', { step, total: headings.length })}>
        {headings.map((heading, index) => <span key={heading} aria-hidden="true" data-current={index + 1 === step} />)}
      </div>
      <div className="tutorial-heading">
        <h2 id="tutorial-title" ref={title} tabIndex={-1} className={step > 2 ? 'tutorial-rule-title' : undefined}>{t(headings[step - 1])}</h2>
        {step === 2 && <PawExample />}
      </div>
      {step === 1 && <PracticeBoard key={1} step={1} advance={() => setStep(2)} animate={animate} />}
      {step === 2 && <PracticeBoard key={2} step={2} advance={() => setStep(3)} animate={animate} />}
      {step === 3 && <figure className="tutorial-example" aria-label="Four differently colored regions with one bunny in each region">
        <RuleBoard cells={regionExample} />
        <figcaption>{t('One bunny in each color.')}</figcaption>
      </figure>}
      {step === 4 && <figure className="tutorial-example" aria-label="One bunny at the intersection of a highlighted row and column. Paw marks show where another bunny cannot go.">
        <RuleBoard cells={crossExample} puzzle={cross} litCells={rowAndColumn} />
        <figcaption>{t('One across. One down.')}</figcaption>
      </figure>}
      {step === 5 && <div className="tutorial-comparison">
        <figure className="tutorial-example tutorial-correct" aria-label="Correct: two bunnies with space between them">
          <RuleBoard cells={separatedExample} />
          <figcaption><span aria-hidden="true">✓</span> {t('Apart')}</figcaption>
        </figure>
        <figure className="tutorial-example tutorial-warning" aria-label="Incorrect: two bunnies touching diagonally">
          <RuleBoard cells={touchingExample} litCells={touchingTiles} />
          <figcaption><span aria-hidden="true">×</span> {t('Touching')}</figcaption>
        </figure>
      </div>}
      <nav className="tutorial-nav" aria-label="Tutorial steps">
        <button type="button" className="tutorial-previous" disabled={step === 1} onClick={() => setStep(step - 1)}>{t('Previous')}</button>
        <button type="button" className="tutorial-skip" onClick={close}>{t('Skip')}</button>
        <button type="button" className={step === headings.length ? 'tutorial-next tutorial-finish' : 'tutorial-next'} onClick={step === headings.length ? close : () => setStep(step + 1)}>
          {t(step === headings.length ? 'Finish' : 'Next')}
        </button>
      </nav>
      <span className="tutorial-carrot" aria-hidden="true"><HudIcon kind="carrot" /></span>
    </div>
  </dialog>
}
