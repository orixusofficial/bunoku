import { memo, useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Color, InstancedMesh, Matrix4, MeshStandardMaterial, OrthographicCamera, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { CellState, PuzzleDefinition } from '../src/game/puzzle.ts'
import { boardColors } from './palette.ts'
import { RabbitFace } from './Rabbit.tsx'
import { TileSymbol } from './TileSymbols.tsx'
import { HintPointer } from './HintPointer.tsx'
import { useBoardGestures } from './useBoardGestures.ts'
import type { BoardGesture, DiscoveryEvent } from './levelOne.ts'
import { DiscoveryEffect } from './DiscoveryEffect.tsx'

const playingArea = 7.2
const trayWidth = 7.7
const tileHeight = 0.26
const tileTop = 0.56
const tileGap = 0.05
const footGeometry = new RoundedBoxGeometry(trayWidth, 0.42, trayWidth, 3, 0.2)
const rimGeometry = new RoundedBoxGeometry(trayWidth + 0.1, 0.23, trayWidth + 0.1, 3, 0.11)
const insetGeometry = new RoundedBoxGeometry(7.31, 0.15, 7.31, 2, 0.07)

function tileGeometry(size: number) {
  const pitch = playingArea / size
  const tileWidth = pitch - tileGap
  return new RoundedBoxGeometry(tileWidth, tileHeight, tileWidth, 3, Math.min(pitch * 0.13, 0.12))
}

const tilesBySize: Record<number, RoundedBoxGeometry> = Object.fromEntries([4, 6, 8, 9].map((size) => [size, tileGeometry(size)]))
const tileMaterial = new MeshStandardMaterial({ roughness: 0.52 })

function cellPosition(index: number, size: number): [number, number] {
  const pitch = playingArea / size
  const center = (size - 1) / 2
  return [((index % size) - center) * pitch, (Math.floor(index / size) - center) * pitch]
}

function FrameBoard() {
  const set = useThree((state) => state.set)
  const { width, height } = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    if (width <= 0 || height <= 0) return
    const visibleHeight = Math.max(8.7, (8.55 * height) / width)
    const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 50)
    camera.zoom = height / visibleHeight
    camera.position.set(0, 12, 5.5)
    camera.lookAt(0, 0.25, 0)
    camera.updateProjectionMatrix()
    set({ camera })
    invalidate()
  }, [width, height, set, invalidate])

  return null
}

const noFailures: readonly number[] = []

function Tiles({ puzzle, failed, litCells }: { puzzle: PuzzleDefinition; failed: readonly number[]; litCells?: readonly number[] }) {
  const mesh = useRef<InstancedMesh>(null)
  const invalidate = useThree((state) => state.invalidate)

  useLayoutEffect(() => {
    const tiles = mesh.current
    if (!tiles) return
    const matrix = new Matrix4()
    const color = new Color()
    puzzle.regions.forEach((region, index) => {
      const [x, z] = cellPosition(index, puzzle.size)
      tiles.setMatrixAt(index, matrix.makeTranslation(x, tileTop - tileHeight / 2, z))
      color.set(puzzle.regionColors[region])
      if (failed.includes(index)) color.multiplyScalar(0.44)
      if (litCells && !litCells.includes(index)) color.multiplyScalar(0.21)
      tiles.setColorAt(index, color)
    })
    tiles.instanceMatrix.needsUpdate = true
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true
    tiles.computeBoundingSphere()
    invalidate()
  }, [puzzle, failed, litCells, invalidate])

  return <instancedMesh ref={mesh} args={[tilesBySize[puzzle.size], tileMaterial, puzzle.regions.length]} castShadow receiveShadow />
}

export type TileAnchor = { left: number; top: number }

function ProjectTileAnchor({ index, size, onPosition }: { index: number; size: number; onPosition: (position: TileAnchor) => void }) {
  const camera = useThree((state) => state.camera)
  useLayoutEffect(() => {
    const [x, z] = cellPosition(index, size)
    camera.updateMatrixWorld()
    const point = new Vector3(x, tileTop, z).project(camera)
    onPosition({ left: (point.x + 1) * 50, top: (1 - point.y) * 50 })
  }, [camera, index, onPosition, size])
  return null
}

export const BoardScene = memo(function BoardScene({ puzzle, cells, failed = noFailures, onGesture, hintCell, hintRun = 0, animateSymbols = true, litCells, anchor, discoveries, onDiscoveryEnd }: {
  puzzle: PuzzleDefinition; cells: CellState[]; failed?: readonly number[]; onGesture?: (action: BoardGesture) => void
  hintCell?: number | null; hintRun?: number; animateSymbols?: boolean
  litCells?: readonly number[]; anchor?: { index: number; onPosition: (position: TileAnchor) => void }
  discoveries?: readonly DiscoveryEvent[]; onDiscoveryEnd?: (id: number) => void
}) {
  useBoardGestures(puzzle.size, playingArea, tileTop, tileGap, onGesture)
  const pitch = playingArea / puzzle.size
  const hintPosition = hintCell == null ? null : cellPosition(hintCell, puzzle.size)
  return (
    <>
      <FrameBoard />
      <hemisphereLight args={['#fffaf3', '#d6d0e2', 1.85]} />
      <directionalLight
        position={[-4, 10, 3]}
        color="#fff4e1"
        intensity={2.05}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-normalBias={0.024}
        shadow-radius={3}
      />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[26, 26]} />
        <shadowMaterial opacity={0.19} />
      </mesh>
      <mesh geometry={footGeometry} position-y={0.23} castShadow receiveShadow dispose={null}>
        <meshStandardMaterial color={boardColors.base} roughness={0.73} />
      </mesh>
      <mesh geometry={rimGeometry} position-y={0.305} castShadow receiveShadow dispose={null}>
        <meshStandardMaterial color={boardColors.rim} roughness={0.64} />
      </mesh>
      <mesh geometry={insetGeometry} position-y={0.34} receiveShadow dispose={null}>
        <meshStandardMaterial color={boardColors.seams} roughness={0.94} />
      </mesh>
      <Tiles key={puzzle.size} puzzle={puzzle} failed={failed} litCells={litCells} />
      {anchor && <ProjectTileAnchor {...anchor} size={puzzle.size} />}
      {hintPosition && <HintPointer key={`${puzzle.size}:${hintCell}:${hintRun}`} x={hintPosition[0]} z={hintPosition[1]} top={tileTop} pitch={pitch} animate={animateSymbols} />}
      {cells.map((cell, index) => {
        const failedTile = failed.includes(index)
        const discovery = discoveries?.find((event) => event.index === index)
        if (!failedTile && cell !== 'rabbit' && cell !== 'mark') return null
        const [x, z] = cellPosition(index, puzzle.size)
        return (
          <group key={index} position={[x, tileTop, z]}>
            {cell === 'rabbit' && discovery?.index === index && onDiscoveryEnd ? (
              <DiscoveryEffect key={discovery.id} id={discovery.id} pitch={pitch} count={discovery.count} animate={animateSymbols} finished={onDiscoveryEnd}>
                <group position-z={pitch * .14}><RabbitFace scale={pitch * .89} facing={x < 0 ? .16 : -.14} /></group>
              </DiscoveryEffect>
            ) : cell === 'rabbit' && (
              <group position-z={pitch * 0.14}>
                <RabbitFace scale={pitch * 0.89} facing={x < 0 ? 0.16 : -0.14} />
              </group>
            )}
            {failedTile ? <TileSymbol key="carrot" kind="carrot" size={pitch * 1.35} animate={animateSymbols} />
              : cell === 'mark' && <TileSymbol key="paw" kind="paw" size={pitch * 1.28} animate={animateSymbols} />}
          </group>
        )
      })}
    </>
  )
})
