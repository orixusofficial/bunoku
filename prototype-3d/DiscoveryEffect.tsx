import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Euler, ExtrudeGeometry, Matrix4, MeshBasicMaterial, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3,
  type Group, type InstancedMesh, type Mesh } from 'three'
import { candy } from './palette.ts'

const outline = new Shape()
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + i * Math.PI / 5
  const radius = i % 2 ? .45 : 1
  if (i === 0) outline.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  else outline.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
}
outline.closePath()
const star = new ExtrudeGeometry(outline, { depth: .2, bevelEnabled: true, bevelSize: .07, bevelThickness: .05, bevelSegments: 1, steps: 1 })
const sparkle = new SphereGeometry(1, 6, 4)
const ring = new TorusGeometry(.42, .025, 5, 32)
const particleMaterial = new MeshBasicMaterial({ toneMapped: false })
const colors = [candy.lemon, candy.bubblegum, candy.aqua, candy.lavender, candy.peach]

export function DiscoveryEffect({ id, pitch, count, animate, finished, children }: {
  id: number; pitch: number; count: number; animate: boolean; finished: (id: number) => void; children: ReactNode
}) {
  const bunny = useRef<Group>(null)
  const stars = useRef<InstancedMesh>(null)
  const sparks = useRef<InstancedMesh>(null)
  const halo = useRef<Mesh>(null)
  const started = useRef<number | null>(null)
  const reduced = !animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const amount = 6 + Math.min(count, 4) * 2
  const matrix = useRef(new Matrix4())
  const position = useRef(new Vector3())
  const scale = useRef(new Vector3())
  const rotation = useRef(new Quaternion())
  const angleEuler = useRef(new Euler())
  const ringMaterial = useMemo(() => new MeshBasicMaterial({ color: count >= 4 ? candy.bubblegum : candy.lemon,
    transparent: true, opacity: .3, depthWrite: false, toneMapped: false }), [count])
  useEffect(() => {
    const timer = window.setTimeout(() => finished(id), 1100)
    return () => { window.clearTimeout(timer); ringMaterial.dispose() }
  }, [finished, id, ringMaterial])

  useLayoutEffect(() => {
    for (let i = 0; i < amount; i++) {
      stars.current?.setColorAt(i, new Color(colors[i % colors.length]))
      sparks.current?.setColorAt(i, new Color(colors[(i + 2) % colors.length]))
    }
  }, [amount])

  useFrame((state) => {
    if (reduced) return
    const now = performance.now()
    started.current ??= now
    const t = Math.min((now - started.current) / 1000, 1)
    if (bunny.current) bunny.current.position.y = Math.sin(Math.min(t / .44, 1) * Math.PI) * pitch * .19
    for (let i = 0; i < amount; i++) {
      const angle = i * Math.PI * 2 / amount + .3
      const radius = pitch * (.15 + .57 * (1 - (1 - t) ** 3))
      position.current.set(Math.cos(angle) * radius, pitch * (.13 + Math.sin(t * Math.PI) * (.3 + i % 3 * .07)), Math.sin(angle) * radius)
      scale.current.setScalar(pitch * .075 * Math.sin(Math.PI * Math.min(t * 1.4, 1)) * (1 + Math.min(count, 4) * .07))
      angleEuler.current.set(-1.1, 0, angle + t * 2)
      rotation.current.setFromEuler(angleEuler.current)
      matrix.current.compose(position.current, rotation.current, scale.current)
      stars.current?.setMatrixAt(i, matrix.current)
      position.current.multiplyScalar(.72)
      position.current.y = pitch * (.1 + t * (.5 + (i % 4) * .15))
      scale.current.setScalar(pitch * .022 * Math.sin(Math.PI * t))
      matrix.current.compose(position.current, rotation.current, scale.current)
      sparks.current?.setMatrixAt(i, matrix.current)
    }
    if (stars.current) stars.current.instanceMatrix.needsUpdate = true
    if (sparks.current) sparks.current.instanceMatrix.needsUpdate = true
    if (halo.current) {
      halo.current.scale.setScalar(pitch * (.6 + .65 * t))
      const material = halo.current.material as MeshBasicMaterial
      material.opacity = .5 * (1 - t)
    }
    if (t < 1) state.invalidate()
  })

  return <group name="Bunny discovery effect" dispose={null}>
    <group ref={bunny}>{children}</group>
    {!reduced && <>
      <instancedMesh ref={stars} args={[star, particleMaterial, amount]} frustumCulled={false} />
      <instancedMesh ref={sparks} args={[sparkle, particleMaterial, amount]} frustumCulled={false} />
    </>}
    <mesh ref={halo} geometry={ring} material={ringMaterial} rotation-x={-Math.PI / 2} position-y={.04} scale={pitch} />
  </group>
}
