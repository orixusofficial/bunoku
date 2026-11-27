import { useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { HudIcon } from './HudIcon.tsx'
import { RabbitFace } from './Rabbit.tsx'
import { Settings } from './Settings.tsx'
import './home.css'
import { t, useLanguage } from '../src/i18n.ts'
import { useAllowances } from '../src/useAllowances.ts'
import { allowances, countdown } from '../src/game/allowances.ts'

function Mascot() {
  const { get, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const camera = get().camera
    camera.zoom = Math.min(size.width * .7, size.height * .72)
    camera.updateProjectionMatrix()
    invalidate()
  }, [get, size, invalidate])
  return <group position={[0, -0.35, -0.13]}><RabbitFace scale={1.25} /></group>
}

export function Home({ play, daily, dailyUnlocked, tutorial, animate, setAnimate, loading, error }: {
  play: () => void; daily: () => void; tutorial: () => void
  dailyUnlocked: boolean
  animate: boolean; setAnimate: (value: boolean) => void; loading: boolean; error: string
}) {
  useLanguage()
  const status = useAllowances()
  const attempt = allowances.dailyAttempt()
  const resuming = Boolean(attempt && !attempt.finished)
  const locked = !dailyUnlocked && !resuming
  const coolingDown = !locked && !resuming && status.dailyRemaining > 0
  const [rejecting, setRejecting] = useState(false)
  const rejectionActive = useRef(false)
  function clickDaily() {
    if (rejectionActive.current) return
    if (locked || coolingDown) {
      rejectionActive.current = true
      setRejecting(true)
      return
    }
    daily()
  }
  return <main className="bunoku-home" data-animate={animate}>
    <header className="home-header">
      <h1 className="hud-brand" aria-label="Bunoku">{[...'BUNOKU'].map((letter, index) => <span key={index} aria-hidden="true">{letter}</span>)}</h1>
      <Settings animate={animate} setAnimate={setAnimate} replay={tutorial} />
    </header>
    <section className="home-welcome" aria-labelledby="home-welcome-title">
      <div className="home-mascot" aria-hidden="true">
        <div className="home-mascot-halo" />
        <div className="home-bunny">
          <Canvas orthographic frameloop="demand" dpr={[1, 1.5]} camera={{ position: [0, 12, 5.5], zoom: 230 }}
            gl={{ powerPreference: 'low-power', alpha: true }}>
            <hemisphereLight args={['#fffaf3', '#d6d0e2', 1.85]} />
            <directionalLight position={[-4, 10, 3]} color="#fff4e1" intensity={2.05} />
            <Mascot />
          </Canvas>
        </div>
        <span className="home-decoration home-decoration-paw"><HudIcon kind="hint" /></span>
        <span className="home-decoration home-decoration-carrot"><HudIcon kind="carrot" /></span>
      </div>
      <h2 id="home-welcome-title">{t('Welcome to Bunoku!')}</h2>
      <p>{t('A little bunny adventure awaits!')}</p>
    </section>
    <nav className="home-actions" aria-label="Main menu">
      <button className="home-play" disabled={loading} onClick={play}><span>{t("Let's Play!")}</span><span aria-hidden="true">›</span></button>
      <button className="home-daily" data-unavailable={locked || coolingDown} data-rejecting={rejecting}
        aria-disabled={locked || coolingDown || undefined} disabled={loading || !status.available} onClick={clickDaily}
        onAnimationEnd={event => {
          if (event.target !== event.currentTarget) return
          rejectionActive.current = false
          setRejecting(false)
        }}>
        {rejecting && <strong className="daily-nope" role="status">{t('NOPE!')}</strong>}
        <span>{t('Daily Puzzle')}{locked ? <small>{t('Unlock at Level 10')}</small> : coolingDown ? <small>{t('Next puzzle in {time}', { time: countdown(status.dailyRemaining) })}</small> : null}</span>
        <span aria-hidden="true">{locked ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M7 10V7a5 5 0 0 1 10 0v3" /><rect x="4" y="10" width="16" height="12" rx="4" /><path d="M12 15v3" /></svg> : '✦'}</span>
      </button>
      <button className="home-tutorial" disabled={loading} onClick={tutorial}><span>{t('How to Play')}</span><span aria-hidden="true">?</span></button>
    </nav>
    <p className="home-status" role="status">{loading ? 'Preparing your puzzle…' : error}</p>
  </main>
}
