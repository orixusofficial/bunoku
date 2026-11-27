import type { CellState, PuzzleDefinition } from '../src/game/puzzle.ts'
import { candy } from './palette.ts'

export type PreviewSize = 4 | 9

type PreviewBoard = { puzzle: PuzzleDefinition; cells: CellState[]; failed: readonly number[] }

function preview(puzzle: PuzzleDefinition, rabbits: number[], marks: number[], failed: number[] = []): PreviewBoard {
  const cells = puzzle.regions.map<CellState>((_, index) => {
    if (rabbits.includes(index)) return 'rabbit'
    if (marks.includes(index)) return 'mark'
    return 'empty'
  })
  return { puzzle, cells, failed }
}

// Static fixtures captured from the puzzle generator. Only the preview palette is customized.
export const previews: Record<PreviewSize, PreviewBoard> = {
  4: preview({
    level: 1,
    size: 4,
    rabbitCount: 4,
    regions: [
      0, 2, 2, 2,
      0, 2, 2, 1,
      0, 0, 0, 3,
      0, 0, 3, 3,
    ],
    regionColors: [candy.mint, candy.sky, candy.lemon, candy.bubblegum],
    solution: [7, 14, 1, 8],
    startRegion: 1,
  }, [1, 14], [3, 6, 9]),
  9: preview({
    level: 10,
    size: 9,
    rabbitCount: 9,
    regions: [
      4, 4, 4, 4, 4, 4, 4, 8, 8,
      4, 4, 4, 4, 8, 8, 8, 8, 5,
      4, 4, 4, 4, 3, 3, 8, 3, 5,
      1, 1, 1, 3, 3, 3, 3, 3, 5,
      1, 7, 1, 1, 1, 3, 3, 5, 5,
      1, 7, 7, 1, 7, 7, 5, 5, 2,
      7, 7, 7, 7, 7, 2, 5, 2, 2,
      7, 6, 6, 2, 2, 2, 2, 2, 6,
      7, 0, 6, 6, 6, 6, 6, 6, 6,
    ],
    regionColors: [candy.peach, candy.mint, candy.lemon, candy.sky, candy.bubblegum, candy.lavender, candy.aqua, candy.coral, candy.cream],
    solution: [73, 71, 59, 47, 43, 27, 22, 15, 3],
    startRegion: 0,
  }, [22, 47, 71], [4, 12, 13, 23, 37, 45, 53, 61, 68, 78], [30, 67]),
}
