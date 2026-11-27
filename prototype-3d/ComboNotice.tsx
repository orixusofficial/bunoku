import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { RabbitFace } from './Rabbit.tsx'

export function ComboNotice({ count, animate, dismiss }: { count: number; animate: boolean; dismiss: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(dismiss, 1450)
    return () => window.clearTimeout(timer)
  }, [dismiss])
  const label = count === 2 ? 'DOUBLE' : count === 3 ? 'TRIPLE' : 'PERFECT'
  return <div className={`combo-notice combo-${label.toLowerCase()}`} role="status" data-animate={animate}>
    <div className="combo-bunnies" aria-hidden="true">
      <Canvas orthographic frameloop="demand" dpr={1} camera={{ position: [0, 12, 5.5], zoom: 36 }}>
        <hemisphereLight args={['#fffaf3', '#d6d0e2', 1.85]} />
        <directionalLight position={[-4, 10, 3]} color="#fff4e1" intensity={2.05} />
        <group position={[-.4, -.35, -.13]}><RabbitFace scale={.85} facing={.12} /></group>
        <group position={[.4, -.3, -.13]}><RabbitFace scale={.85} facing={-.12} /></group>
      </Canvas>
    </div>
    <strong>{label}!</strong>
    <svg className="combo-sparkle" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 1Q13 10 23 12Q13 14 12 23Q10 14 1 12Q10 10 12 1Z" fill="#fff1d6" stroke="#9871b6" strokeWidth="1.5" /></svg>
  </div>
}
