import type { Move } from 'chess.js'

import type { GameModel } from './game-model'
import type { OpeningBook } from './openings'
import { reviewMove, uciOf, type EvaluatedPosition, type GameAnalysis, type MoveReview } from './review'

/** Moves the reader tries for themselves, branching off the game after `rootPly` plies. */
export type TriedLine = {
  rootPly: number
  moves: Move[]
  /** How many of the moves are on the board; stepping back keeps the rest. */
  step: number
}

/** Adds a move at the current step, replacing whatever was tried after it. */
export function extendLine(line: TriedLine, move: Move): TriedLine {
  const next = line.moves[line.step]
  if (next && uciOf(next) === uciOf(move)) return { ...line, step: line.step + 1 }
  return { ...line, moves: [...line.moves.slice(0, line.step), move], step: line.step + 1 }
}

/** The position after each step of the line, starting with the one it branches from. */
export function lineFens(line: TriedLine, model: GameModel): string[] {
  return [model.fens[line.rootPly], ...line.moves.map((move) => move.after)]
}

/**
 * Grades tried moves the way the game's own moves are graded. A move stays null
 * until the positions on both sides of it have been evaluated.
 */
export function reviewLine(
  line: TriedLine,
  model: GameModel,
  analysis: GameAnalysis,
  positionOf: (fen: string) => EvaluatedPosition | undefined,
  book: OpeningBook | null,
): Array<MoveReview | null> {
  const { rootPly } = line
  const fens = lineFens(line, model)
  let inBook = book !== null && model.fens.slice(1, rootPly + 1).every((fen) => book.has(fen))
  let opponentLoss = analysis.moves[rootPly - 1]?.winLoss ?? 0

  return line.moves.map((move, index) => {
    inBook = inBook && Boolean(book?.has(move.after))
    const before = positionOf(fens[index])
    const after = positionOf(fens[index + 1])
    if (!before || !after) {
      opponentLoss = 0
      return null
    }
    const review = reviewMove({
      ply: rootPly + index + 1,
      move,
      previous: line.moves[index - 1] ?? model.moves[rootPly - 1] ?? null,
      before,
      after,
      opponentLoss,
      inBook,
      opening: inBook ? (book?.nameOf(move.after) ?? null) : null,
    })
    opponentLoss = review.winLoss
    return review
  })
}
