import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ExtrudeGeometry, Shape, type Group } from 'three'
import { RabbitFace } from './Rabbit.tsx'
import { TileSymbol } from './TileSymbols.tsx'
import { CanvasBoundary } from './CanvasBoundary.tsx'
import { candy } from './palette.ts'
import type { LevelOutcome } from './levelOne.ts'
import { t, useLanguage } from '../src/i18n.ts'
import './result.css'

const outline = new Shape()
for (let index = 0; index < 10; index++) {
  const angle = Math.PI / 2 + index * Math.PI / 5
  const radius = index % 2 === 0 ? 1 : .47
  const x = Math.cos(angle) * radius
  const y = Math.sin(angle) * radius
  if (index === 0) outline.moveTo(x, y)
  else outline.lineTo(x, y)
}
outline.closePath()
const star = new ExtrudeGeometry(outline, { depth: .24, bevelSize: .08, bevelThickness: .06, bevelSegments: 1 })
const starColors = [candy.lemon, candy.bubblegum, candy.sky, candy.lavender, candy.mint]

function ResultScene({ passed, animate }: { passed: boolean; animate: boolean }) {
  const { get, size, invalidate } = useThree()
  const bunny = useRef<Group>(null)
  const stars = useRef<Group>(null)
  const started = useRef<number | null>(null)
  const motion = animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useLayoutEffect(() => {
    if (size.width <= 0 || size.height <= 0) return
    const camera = get().camera
    camera.zoom = Math.min(size.width / 3.5, size.height / 2.55)
    camera.lookAt(0, .75, 0)
    camera.updateProjectionMatrix()
    invalidate()
  }, [get, size, invalidate])

  useFrame((state) => {
    if (!passed || !motion) return
    const now = performance.now()
    started.current ??= now
    const progress = Math.min((now - started.current) / 850, 1)
    if (bunny.current) bunny.current.position.y = .32 * Math.sin(Math.PI * Math.min(progress * 1.45, 1))
    if (stars.current) {
      stars.current.visible = progress < 1
      stars.current.scale.setScalar(.64 + progress * .4)
      stars.current.children.forEach((piece, index) => {
        piece.rotation.z = (index - 2) * .24 + progress * 1.4
        piece.scale.setScalar(.15 * Math.sin(Math.PI * progress))
      })
    }
    if (progress < 1) state.invalidate()
  })

  return <>
    <hemisphereLight args={['#fffaf3', '#d6d0e2', 1.9]} />
    <directionalLight position={[-3, 7, 4]} color="#fff4e1" intensity={2.15} />
    <group ref={bunny} position-x={passed ? 0 : -.25}>
      <RabbitFace scale={2.65} pose={passed ? 'happy' : 'resting'} facing={passed ? .03 : .12} />
    </group>
    {passed && motion && <group ref={stars} position={[0, .9, 0]} rotation-x={-1.1}>
      {starColors.map((color, index) => {
        const angle = .15 + index * Math.PI / 4
        return <mesh key={color} geometry={star} dispose={null} position={[Math.cos(angle) * 1.38, Math.sin(angle) * 1.04, .15]} scale={0}>
          <meshStandardMaterial color={color} roughness={.6} />
        </mesh>
      })}
    </group>}
    {!passed && <group position={[1, .18, .38]} rotation-y={.35}>
      <TileSymbol kind="carrot" size={1.85} animate={false} />
    </group>}
  </>
}

export function GameResult({ outcome, remaining, daily, animate, next, restart, home }: {
  outcome: LevelOutcome; remaining: number; daily: boolean; animate: boolean
  next: () => void; restart: () => void; home: () => void
}) {
  const language = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const passed = outcome === 'pass'
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog ref={dialog} className={`result-dialog result-${outcome}`} aria-labelledby={title}
    data-animate={animate} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} onCancel={(event) => event.preventDefault()}>
    <div className="result-visual" aria-hidden="true">
      <CanvasBoundary decorative><Canvas orthographic frameloop="demand" dpr={[1, 1.5]} gl={{ powerPreference: 'low-power' }}
        camera={{ position: [0, 10, 4.8] }}>
        <ResultScene passed={passed} animate={animate} />
      </Canvas></CanvasBoundary>
    </div>
    <h2 id={title}>{t(passed ? 'Level complete!' : 'Out of carrots!')}</h2>
    {!passed && <p>{t('Bunnies remaining: {count}', { count: remaining })}</p>}
    <button type="button" onClick={daily ? home : passed ? next : restart}>{t(daily ? 'Home' : passed ? 'Next level!' : 'Restart')}</button>
  </dialog>
}
