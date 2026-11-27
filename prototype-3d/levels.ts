import { generateProgressivePuzzle } from '../src/game/generator.ts'
import { gridForLevel } from '../src/game/levels.ts'
import { countSolutions, validatePuzzle } from '../src/game/puzzle.ts'
import { levelOne } from './levelOne.ts'
import { candy } from './palette.ts'

const difficultyBySize: Record<number, string> = { 4: 'Easy', 6: 'Normal', 8: 'Hard', 9: 'Expert' }

export function levelDetails(level: number) {
  const size = gridForLevel(level)
  return { size, difficulty: difficultyBySize[size] }
}

function levelRandom(level: number, attempt: number) {
  // Hash the full level number instead of truncating it to its low 32 bits.
  let state = 2166136261
  for (const character of `bunoku-3d-v1:${level}:${attempt}`) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function layoutKey(regions: number[], size: number) {
  // Compare the physical shapes, ignoring color IDs and board rotation/reflection.
  const variants: string[] = []
  for (const mirrored of [false, true]) {
    for (let turns = 0; turns < 4; turns++) {
      const ids = new Map<number, number>()
      let signature = ''
      for (let cell = 0; cell < regions.length; cell++) {
        let row = Math.floor(cell / size)
        let column = mirrored ? size - 1 - cell % size : cell % size
        for (let turn = 0; turn < turns; turn++) [row, column] = [column, size - 1 - row]
        const id = regions[row * size + column]
        if (!ids.has(id)) ids.set(id, ids.size)
        signature += ids.get(id)
      }
      variants.push(signature)
    }
  }
  return variants.sort()[0]
}

function layoutGroup(regions: number[], size: number) {
  let hash = 2166136261
  for (const id of layoutKey(regions, size)) hash = Math.imul(hash ^ id.charCodeAt(0), 16777619)
  return (hash ^ (hash >>> 16)) & 3
}

function levelGroup(size: number, level: number) {
  const decade = Math.floor(level / 10)
  const ordinary = level - 1 - 2 * decade - Number(level % 10 >= 5)
  return (size === 6 ? ordinary : decade) % 4
}

function candidate(size: number, level: number, attempt: number) {
  const samples = 1 + Math.min(32, Math.floor(8 * Math.log2(1 + (level - 1) / 14)))
  const group = levelGroup(size, level)
  const random = levelRandom(level, attempt)
  const puzzle = generateProgressivePuzzle(size, level, false, random, {
    selectionSamples: samples,
    acceptsLayout: (regions) => layoutGroup(regions, size) === group,
  })
  const colors = Object.values(candy)
  for (let i = colors.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[colors[i], colors[j]] = [colors[j], colors[i]]
  }
  return { ...puzzle, regionColors: colors.slice(0, size) }
}

export function create3dLevel(level: number) {
  const size = gridForLevel(level)
  if (level === 1) return levelOne
  // Consecutive boards of any given size come from different shape groups.
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const puzzle = candidate(size, level, attempt)
      if (validatePuzzle(puzzle) && countSolutions(puzzle.regions, 2) === 1) return puzzle
    } catch (error) {
      if (!(error instanceof Error) || !error.message.startsWith('We couldn’t prepare a puzzle')) throw error
    }
  }
  throw new Error('This level couldn’t be prepared. Return to level selection to keep playing.')
}
