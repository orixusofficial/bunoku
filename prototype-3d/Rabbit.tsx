import {
  CatmullRomCurve3,
  Float32BufferAttribute,
  LatheGeometry,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const sides = [-1, 1] as const

function combine(parts: BufferGeometry[]) {
  const geometry = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  return geometry
}

// Revolve a rounded profile with its widest point below the eyes.
function head() {
  const profile = Array.from({ length: 29 }, (_, i) => {
    const angle = Math.PI * i / 28
    const height = -Math.cos(angle)
    const breadth = Math.sin(angle) * (0.389 - 0.044 * height)
    return new Vector2(breadth, height * 0.326)
  })
  return new LatheGeometry(profile, 44).scale(1, 1, 0.88)
}

// Turn a rounded lobe sideways and curl the tip down and forward.
function ear(side: number, inner: boolean) {
  const mesh = inner ? new RingGeometry(0, 1, 28, 4) : new SphereGeometry(1, 28, 18)
  const points = mesh.attributes.position
  for (let i = 0; i < points.count; i++) {
    const across = points.getX(i) * (inner ? 0.66 : 1) + (inner ? -0.08 * side : 0)
    const along = points.getY(i) * (inner ? 0.74 : 1)
    const front = inner ? Math.sqrt(Math.max(0, 1 - across ** 2 - along ** 2)) : points.getZ(i)
    const t = (along + 1) / 2
    const reach = 0.247
    const rise = side < 0 ? 0.172 : 0.204
    const angle = t * 2.16
    const x = 0.145 + reach * t
    const y = 0.229 + rise * Math.sin(angle)
    const tangentY = rise * 2.16 * Math.cos(angle)
    const radius = (0.112 - 0.021 * t) / Math.hypot(reach, tangentY)
    const thickness = 0.086 - 0.012 * t
    points.setXYZ(
      i,
      side * x - across * tangentY * radius,
      y + side * across * reach * radius,
      -0.078 + 0.122 * t ** 2 + front * thickness + (inner ? 0.004 : 0),
    )
  }
  // The sweep reverses winding, so restore outward-facing triangles.
  const indices = mesh.index!
  for (let i = 0; i < indices.count; i += 3) {
    const second = indices.getX(i + 1)
    indices.setX(i + 1, indices.getX(i + 2))
    indices.setX(i + 2, second)
  }
  mesh.computeVertexNormals()
  return mesh
}

function button(width: number, height: number, depth: number) {
  return new SphereGeometry(1, 20, 14).scale(width, height, depth)
}

function eyePart(side: number, geometry: BufferGeometry) {
  return geometry.rotateY(side * 0.39).translate(side * 0.151, -0.018, 0.312)
}

function cheek(side: number) {
  const mesh = new RingGeometry(0, 1, 24, 5)
  const points = mesh.attributes.position
  const colors: number[] = []
  for (let i = 0; i < points.count; i++) {
    const u = points.getX(i)
    const v = points.getY(i)
    const x = side * 0.245 + u * 0.085
    const y = -0.121 + v * 0.062
    const height = y / 0.326
    const breadth = 0.389 - 0.044 * height
    const z = Math.sqrt(Math.max(0, 1 - (x / breadth) ** 2 - height ** 2)) * breadth * 0.88
    points.setXYZ(i, x, y, z + 0.003)
    colors.push(1, 1, 1, 0.85 * Math.max(0, 1 - u ** 2 - v ** 2) ** 1.8)
  }
  mesh.setAttribute('color', new Float32BufferAttribute(colors, 4))
  mesh.computeVertexNormals()
  return mesh
}

const smile = new CatmullRomCurve3([
  new Vector3(-0.031, -0.119, 0.33),
  new Vector3(-0.017, -0.131, 0.33),
  new Vector3(0, -0.126, 0.331),
  new Vector3(0.017, -0.131, 0.33),
  new Vector3(0.031, -0.119, 0.33),
])

const geometry = {
  head: head(),
  ears: combine(sides.map((side) => ear(side, false))),
  innerEar: combine(sides.map((side) => ear(side, true))),
  eyes: combine(sides.map((side) => eyePart(side, button(0.072, 0.081, 0.034)))),
  highlights: combine(sides.flatMap((side) => [
    eyePart(side, button(0.023, 0.02, 0.009).translate(-0.022, 0.027, 0.029)),
    eyePart(side, button(0.01, 0.01, 0.005).translate(0.019, -0.015, 0.032)),
  ])),
  blush: combine(sides.map(cheek)),
  nose: button(0.028, 0.017, 0.018).translate(0, -0.086, 0.339),
  smile: new TubeGeometry(smile, 16, 0.0056, 6, false),
}

function restingEar(side: number, inner: boolean) {
  return ear(side, inner).translate(-side * .145, -.229, .078)
    .rotateZ(-side * .28).translate(side * .145, .229, -.078)
}
const restingEars = {
  fur: combine(sides.map((side) => restingEar(side, false))),
  inner: combine(sides.map((side) => restingEar(side, true))),
}
const happySmile = geometry.smile.clone().translate(0, .12, -.33).scale(1.25, 1.15, 1).translate(0, -.12, .33)
const restingMouth = new TubeGeometry(new CatmullRomCurve3([
  new Vector3(-.025, -.133, .331),
  new Vector3(0, -.12, .332),
  new Vector3(.025, -.133, .331),
]), 12, .0056, 6, false)

const classicMaterials = {
  fur: new MeshStandardMaterial({ color: '#fff8eb', roughness: 0.78 }),
  innerEar: new MeshStandardMaterial({ color: '#efaabe', roughness: 0.84 }),
  eyes: new MeshStandardMaterial({ color: '#3f2829', roughness: 0.24 }),
  highlights: new MeshStandardMaterial({ color: '#fffdf7', roughness: 0.28, emissive: '#6a615a' }),
  blush: new MeshStandardMaterial({ color: '#f3a6b2', roughness: 0.86, vertexColors: true, transparent: true, depthWrite: false }),
  nose: new MeshStandardMaterial({ color: '#e888a0', roughness: 0.49 }),
  smile: new MeshStandardMaterial({ color: '#734853', roughness: 0.88 }),
}

const layers = ['innerEar', 'eyes', 'highlights', 'blush', 'nose', 'smile'] as const

export function RabbitFace({ scale = 1, facing = 0, materials, pose = 'classic' }: {
  scale?: number
  facing?: number
  materials?: Partial<typeof classicMaterials>
  pose?: 'classic' | 'happy' | 'resting'
}) {
  const fur = materials?.fur ?? classicMaterials.fur
  return (
    <group scale={scale} rotation-y={facing} dispose={null}>
      <group position={[0, 0.313, 0.15]} rotation-x={-1.1}>
        <mesh geometry={geometry.head} material={fur} castShadow />
        <mesh geometry={pose === 'resting' ? restingEars.fur : geometry.ears} material={fur} castShadow />
        {layers.map((layer) => (
          <mesh key={layer} geometry={
            layer === 'smile' && pose === 'happy' ? happySmile :
            layer === 'smile' && pose === 'resting' ? restingMouth :
            layer === 'innerEar' && pose === 'resting' ? restingEars.inner : geometry[layer]
          } material={materials?.[layer] ?? classicMaterials[layer]} />
        ))}
      </group>
    </group>
  )
}
