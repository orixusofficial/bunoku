import { create3dLevel } from './levels.ts'
import { createDailyPuzzle } from '../src/game/puzzle.ts'
import { candy } from './palette.ts'

self.onmessage = ({ data }: MessageEvent<number | 'daily'>) => {
  try {
    const puzzle = data === 'daily' ? { ...createDailyPuzzle(), regionColors: Object.values(candy) } : create3dLevel(data)
    self.postMessage({ puzzle })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'This level couldn’t be prepared.' })
  }
}
