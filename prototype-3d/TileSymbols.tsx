import { useFrame } from '@react-three/fiber'
import { ExtrudeGeometry, MeshStandardMaterial, Shape, SphereGeometry, type Group } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { useRef } from 'react'
import { candy } from './palette.ts'

const sphere = new SphereGeometry(1, 16, 10)

function oval(x: number, y: number, z: number, width: number, height: number, depth: number, turn = 0) {
  return sphere.clone().scale(width, height, depth).rotateY(turn).translate(x, y, z)
}

const pads = [
  oval(0, 0.033, 0.071, 0.135, 0.045, 0.106),
  oval(-0.13, 0.026, -0.078, 0.049, 0.033, 0.062, -0.28),
  oval(0, 0.028, -0.128, 0.053, 0.035, 0.069),
  oval(0.13, 0.026, -0.078, 0.049, 0.033, 0.062, 0.28),
]
const paw = mergeGeometries(pads)
function resizePad(pad: SphereGeometry, width: number, height: number) {
  pad.computeBoundingBox()
  const { min, max } = pad.boundingBox!
  const x = (min.x + max.x) / 2
  const z = (min.z + max.z) / 2
  return pad.clone().translate(-x, 0, -z).scale(width, height, width).translate(x, 0, z)
}
const pawRims = pads.map((pad) => resizePad(pad, 1.12, 0.46))
const pinkInsets = pads.map((pad) => resizePad(pad, 0.81, 0.72))
const pawBase = mergeGeometries(pawRims)
const hintPadGeometry = mergeGeometries(pinkInsets)
pawRims.forEach((rim) => rim.dispose())
pinkInsets.forEach((pad) => pad.dispose())
pads.forEach((pad) => pad.dispose())

function bittenBody() {
  const shape = new Shape()
  shape.moveTo(-0.11, 0.084)
  shape.bezierCurveTo(-0.108, 0.155, 0.105, 0.155, 0.111, 0.084)
  shape.bezierCurveTo(0.114, 0.016, 0.09, -0.13, 0.064, -0.183)
  // Three soft scallops make the missing tip readable from above.
  shape.bezierCurveTo(0.048, -0.14, 0.016, -0.15, 0.007, -0.169)
  shape.bezierCurveTo(-0.003, -0.123, -0.036, -0.112, -0.055, -0.145)
  shape.bezierCurveTo(-0.056, -0.111, -0.076, -0.096, -0.09, -0.119)
  shape.bezierCurveTo(-0.098, -0.08, -0.109, 0.017, -0.11, 0.084)
  return new ExtrudeGeometry(shape, {
    depth: 0.045, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.013, bevelSegments: 3, curveSegments: 8,
  }).rotateX(-Math.PI / 2).translate(0, 0.025, 0.034)
}

const carrot = bittenBody()
const leafParts = [
  oval(-0.043, 0.051, -0.122, 0.031, 0.025, 0.062, 0.64),
  oval(0.009, 0.056, -0.149, 0.033, 0.027, 0.069, -0.13),
  oval(0.059, 0.05, -0.115, 0.027, 0.022, 0.054, -0.72),
]
const leaves = mergeGeometries(leafParts)
leafParts.forEach((leaf) => leaf.dispose())
sphere.dispose()

const pawMaterial = new MeshStandardMaterial({ color: candy.bubblegum, roughness: 0.53 })
const carrotMaterial = new MeshStandardMaterial({ color: '#ff9b54', roughness: 0.55 })
const leafMaterial = new MeshStandardMaterial({ color: '#65b57d', roughness: 0.66 })
const hintFur = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.48 })
const hintPads = new MeshStandardMaterial({ color: candy.bubblegum, roughness: 0.5 })

export function HintPaw() {
  return <group dispose={null}>
    <mesh geometry={pawBase} material={hintFur} scale-y={1.85} />
    <mesh geometry={hintPadGeometry} material={hintPads} position-y={0.028} />
  </group>
}

export function TileSymbol({ kind, size, animate = true }: { kind: 'paw' | 'carrot'; size: number; animate?: boolean }) {
  const group = useRef<Group>(null)
  const started = useRef<number | null>(null)
  const finished = useRef(false)
  const tilt = kind === 'carrot' ? -0.72 : 0

  useFrame((state) => {
    if (!animate || !group.current || finished.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finished.current = true
      return
    }
    const now = performance.now()
    started.current ??= now
    const elapsed = now - started.current
    if (kind === 'paw') {
      const growing = elapsed < 65
      const t = growing ? elapsed / 65 : Math.min((elapsed - 65) / 75, 1)
      const ease = t * t * (3 - 2 * t)
      group.current.scale.setScalar(size * (growing ? 0.85 + 0.2 * ease : 1.05 - 0.05 * ease))
      if (elapsed < 140) state.invalidate()
      else finished.current = true
      return
    }
    const t = Math.min(elapsed / 310, 1)
    const pop = 1 - 0.56 * (1 - t) ** 3 + 0.22 * Math.sin(Math.PI * t) * (1 - t)
    group.current.scale.setScalar(size * pop)
    group.current.position.y = 0.055 * Math.sin(Math.PI * t)
    group.current.rotation.y = tilt + 0.42 * Math.sin(2 * Math.PI * t) * (1 - t)
    if (t < 1) state.invalidate()
    else finished.current = true
  })

  return <group ref={group} name={kind === 'paw' ? 'Paw print' : 'Half-eaten carrot'} scale={size} rotation-y={tilt} dispose={null}>
    {kind === 'paw' ? <>
      <mesh geometry={pawBase} material={hintFur} />
      <mesh geometry={paw} material={pawMaterial} castShadow />
    </> : <>
      <mesh geometry={carrot} material={carrotMaterial} castShadow />
      <mesh geometry={leaves} material={leafMaterial} castShadow />
    </>}
  </group>
}
