import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { ExtrudeGeometry, Float32BufferAttribute, RingGeometry, Shape, type Group } from 'three'
import { HintPaw } from './TileSymbols.tsx'

const pointerTip = new Shape()
  .moveTo(-0.061, -0.142)
  .quadraticCurveTo(0, -0.095, 0.061, -0.142)
  .lineTo(0.013, -0.246)
  .quadraticCurveTo(0, -0.264, -0.013, -0.246)
  .closePath()
const tipGeometry = new ExtrudeGeometry(pointerTip, {
  depth: 0.015, bevelSegments: 2, bevelSize: 0.009, bevelThickness: 0.008, curveSegments: 5,
}).rotateX(-Math.PI / 2)

const glow = new RingGeometry(0, 0.36, 24, 6).rotateX(-Math.PI / 2)
const points = glow.attributes.position
const colors: number[] = []
for (let index = 0; index < points.count; index++) {
  const radius = Math.hypot(points.getX(index), points.getZ(index)) / 0.36
  colors.push(1, 1, 1, Math.max(0, 1 - radius) ** 1.6)
}
glow.setAttribute('color', new Float32BufferAttribute(colors, 4))

const bouncePeriod = 320
const loopDuration = bouncePeriod * 2 + 350

export function HintPointer({ x, z, top, pitch, animate }: {
  x: number; z: number; top: number; pitch: number; animate: boolean
}) {
  const pointer = useRef<Group>(null)
  const timeline = useRef<{ active: boolean; last: number | null; elapsed: number }>({ active: false, last: null, elapsed: 0 })
  const invalidate = useThree((state) => state.invalidate)
  const restHeight = top + pitch * 0.52

  useLayoutEffect(() => {
    const motion = animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    timeline.current = { active: motion, last: null, elapsed: 0 }
    if (pointer.current) pointer.current.position.y = restHeight
    invalidate()
  }, [animate, invalidate, restHeight])

  useFrame(() => {
    const time = timeline.current
    const group = pointer.current
    if (!time.active || !group) return
    const now = performance.now()
    time.elapsed = (time.elapsed + Math.min(115, now - (time.last ?? now))) % loopDuration
    time.last = now
    const progress = Math.min(2, time.elapsed / bouncePeriod)
    const bounce = (1 - Math.cos(2 * Math.PI * progress)) / 2
    group.position.y = restHeight + pitch * 0.15 * bounce
    invalidate()
  })

  return <group ref={pointer} name="Bunny paw hint pointer" position={[x, restHeight, z]} scale={pitch * 0.98}>
    <mesh geometry={glow} position-z={0.028}>
      <meshBasicMaterial color="#fff0f8" opacity={0.55} vertexColors transparent depthWrite={false} toneMapped={false} />
    </mesh>
    <HintPaw />
    <mesh geometry={tipGeometry} position-y={0.012}>
      <meshStandardMaterial color="#ffffff" roughness={0.48} />
    </mesh>
  </group>
}
