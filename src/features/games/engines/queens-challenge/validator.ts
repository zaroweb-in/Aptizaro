import { evaluateQueensBoard, solveRegionQueens } from './solver'
import type { QueensPuzzle } from './types'

export interface QueensPuzzleValidationResult {
  readonly valid: boolean
  readonly reason: string
}

export function areRegionsConnectedAndComplete(
  boardSize: number,
  regions: readonly (readonly number[])[],
): QueensPuzzleValidationResult {
  if (regions.length !== boardSize) {
    return { valid: false, reason: 'Region matrix row count does not match board size.' }
  }

  const cellsByRegion = Array.from({ length: boardSize }, () => [] as [number, number][])

  for (let row = 0; row < boardSize; row += 1) {
    const rowRegions = regions[row]
    if (!rowRegions || rowRegions.length !== boardSize) {
      return { valid: false, reason: `Region matrix row ${row} width does not match board size.` }
    }
    for (let col = 0; col < boardSize; col += 1) {
      const regId = rowRegions[col]
      if (
        typeof regId !== 'number' ||
        !Number.isInteger(regId) ||
        regId < 0 ||
        regId >= boardSize
      ) {
        return { valid: false, reason: `Invalid region id at (${row}, ${col}).` }
      }
      cellsByRegion[regId]?.push([row, col])
    }
  }

  const directions = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const

  for (let regionId = 0; regionId < boardSize; regionId += 1) {
    const cells = cellsByRegion[regionId]
    if (!cells || cells.length === 0) {
      return { valid: false, reason: `Region ${regionId} is empty.` }
    }

    const start = cells[0]!
    const visited = new Set<string>([`${start[0]},${start[1]}`])
    const queue: [number, number][] = [start]

    while (queue.length > 0) {
      const [r, c] = queue.shift()!
      for (const [dr, dc] of directions) {
        const nr = r + dr
        const nc = c + dc
        if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) continue
        if (regions[nr]?.[nc] !== regionId) continue
        const key = `${nr},${nc}`
        if (!visited.has(key)) {
          visited.add(key)
          queue.push([nr, nc])
        }
      }
    }

    if (visited.size !== cells.length) {
      return { valid: false, reason: `Region ${regionId} is disconnected.` }
    }
  }

  return { valid: true, reason: 'All regions are valid and orthogonally connected.' }
}

export function validateQueensPuzzle(puzzle: QueensPuzzle): QueensPuzzleValidationResult {
  const { boardSize, regions, solution } = puzzle

  if (!Number.isInteger(boardSize) || boardSize < 4 || boardSize > 10) {
    return { valid: false, reason: `Unsupported board size ${boardSize}.` }
  }

  const regionCheck = areRegionsConnectedAndComplete(boardSize, regions)
  if (!regionCheck.valid) {
    return regionCheck
  }

  if (solution.length !== boardSize) {
    return { valid: false, reason: 'Reference solution does not contain N queens.' }
  }

  const solutionEval = evaluateQueensBoard(boardSize, solution, regions)
  if (!solutionEval.isComplete) {
    return { valid: false, reason: `Reference solution failed validation: ${solutionEval.summary}` }
  }

  const solved = solveRegionQueens(boardSize, regions, { maxSolutions: 2 })
  if (!solved.solvable) {
    return { valid: false, reason: 'Puzzle constraints allow zero valid solutions.' }
  }
  if (solved.solutionCount > 1) {
    return { valid: false, reason: 'Puzzle admits multiple ambiguous solutions.' }
  }

  return { valid: true, reason: 'Valid unique-solution Region Queens puzzle.' }
}
