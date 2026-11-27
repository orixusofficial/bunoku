import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import { crossedCells, type CellBounds } from '../src/game/dragPath.ts'
import type { BoardGesture } from './levelOne.ts'

export function useBoardGestures(size: number, width: number, top: number, gap: number, dispatch?: (action: BoardGesture) => void) {
  const get = useThree((state) => state.get)

  useEffect(() => {
    if (!dispatch) return
    const canvas = get().gl.domElement
    const pitch = width / size
    const bounds: CellBounds[] = Array.from({ length: size * size }, (_, index) => {
      const left = (index % size) * pitch - width / 2 + gap / 2
      const top = Math.floor(index / size) * pitch - width / 2 + gap / 2
      return { index, left, top, right: left + pitch - gap, bottom: top + pitch - gap }
    })
    const ray = new Raycaster()
    const plane = new Plane(new Vector3(0, 1, 0), -top)
    const ndc = new Vector2()
    const world = new Vector3()
    function project(event: PointerEvent, rect: DOMRect) {
      ndc.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
      ray.setFromCamera(ndc, get().camera)
      return ray.ray.intersectPlane(plane, world)
    }

    let active: { id: number; startX: number; startY: number; x: number; z: number; dragging: boolean; seen: Set<number> } | undefined

    function down(event: PointerEvent) {
      if (active || !event.isPrimary || event.button !== 0) return
      const point = project(event, canvas.getBoundingClientRect())
      const index = point && bounds.find(({ left, right, top, bottom }) => point.x > left && point.x < right && point.z > top && point.z < bottom)?.index
      if (index == null || !point) { dispatch?.({ type: 'endTap' }); return }
      active = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: point.x, z: point.z, dragging: false, seen: new Set([index]) }
      canvas.setPointerCapture(event.pointerId)
      dispatch?.({ type: 'tile', index, at: event.timeStamp })
    }

    function move(event: PointerEvent) {
      const stroke = active
      if (!stroke || event.pointerId !== stroke.id) return
      const rect = canvas.getBoundingClientRect()
      const indices: number[] = []
      const samples = event.getCoalescedEvents?.() ?? []
      const wasDragging = stroke.dragging
      for (const sample of [...samples, event]) {
        if (!stroke.dragging && Math.hypot(sample.clientX - stroke.startX, sample.clientY - stroke.startY) < 7) continue
        stroke.dragging = true
        const point = project(sample, rect)
        if (!point) continue
        for (const index of crossedCells(stroke.x, stroke.z, point.x, point.z, bounds)) {
          if (stroke.seen.has(index)) continue
          stroke.seen.add(index)
          indices.push(index)
        }
        stroke.x = point.x
        stroke.z = point.z
      }
      if (indices.length || (!wasDragging && stroke.dragging)) dispatch?.({ type: 'drag', indices })
    }

    function finish(event: PointerEvent) {
      if (!active || event.pointerId !== active.id) return
      if (event.type === 'pointerup') move(event)
      active = undefined
      dispatch?.({ type: event.type === 'pointerup' ? 'release' : 'endTap' })
    }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', finish)
    canvas.addEventListener('pointercancel', finish)
    canvas.addEventListener('lostpointercapture', finish)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', finish)
      canvas.removeEventListener('pointercancel', finish)
      canvas.removeEventListener('lostpointercapture', finish)
      if (active && canvas.hasPointerCapture(active.id)) canvas.releasePointerCapture(active.id)
    }
  }, [dispatch, gap, get, size, top, width])
}
