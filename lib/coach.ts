import type { Move } from 'chess.js'

import type { EvaluatedPosition, MoveReview } from './review'
import { biggestHangingPiece, findSacrifice, findThreat, PIECE_NAMES, PIECE_VALUES, playLine, playUci } from './tactics'

export type CoachNote = { title: string; detail: string }

const TITLES: Record<MoveReview['classification'], (san: string) => string> = {
  brilliant: (san) => `${san} is brilliant!`,
  great: (san) => `${san} is a great move!`,
  best: (san) => `${san} is the best move`,
  excellent: (san) => `${san} is excellent`,
  good: (san) => `${san} is good`,
  book: (san) => `${san} is a book move`,
  forced: (san) => `${san} is forced`,
  tricky: (san) => `${san} is tricky`,
  inaccuracy: (san) => `${san} is an inaccuracy`,
  mistake: (san) => `${san} is a mistake`,
  miss: (san) => `${san} is a miss`,
  blunder: (san) => `${san} is a blunder`,
}

const movesWord = (count: number) => (count === 1 ? '1 move' : `${count} moves`)

/** Pieces the mover comes out ahead by over the first moves of a line. */
function materialSwing(line: Move[], color: 'w' | 'b'): number {
  return line.reduce((sum, move) => {
    const gain =
      (move.captured ? PIECE_VALUES[move.captured] : 0) +
      (move.promotion ? PIECE_VALUES[move.promotion] - PIECE_VALUES.p : 0)
    return sum + (move.color === color ? gain : -gain)
  }, 0)
}

function describePraise(move: Move, previous: Move | null, after: EvaluatedPosition): string {
  if (after.terminal === 'checkmate') return 'Checkmate. That ends the game.'
  const mate = after.eval.mate
  const mateForMover = mate !== null && mate > 0 === (move.color === 'w')
  if (mateForMover && mate !== null) return `It forces checkmate in ${movesWord(Math.abs(mate))}.`
  if (move.promotion) return `The pawn becomes a ${PIECE_NAMES[move.promotion]}.`
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 'Castling tucks the king away and brings the rook into play.'
  if (move.captured) {
    const taken = PIECE_NAMES[move.captured]
    if (previous?.captured && previous.to === move.to) return `It recaptures the ${taken}.`
    const swing = materialSwing([move, ...playLine(after.fen, after.bestLine.slice(0, 3))], move.color)
    if (swing >= 2) return 'It wins material.'
    if (swing === 1) return 'It wins a pawn.'
    return `It trades off the ${taken}.`
  }
  if (move.san.includes('+')) return 'The check comes at the right moment.'
  return ''
}

/** Says what went wrong, from the clearest reason to the vaguest. */
function describeSlip(move: Move, before: EvaluatedPosition, after: EvaluatedPosition): string {
  const sign = move.color === 'w' ? 1 : -1
  const mateBefore = (before.eval.mate ?? 0) * sign
  const mateAfter = (after.eval.mate ?? 0) * sign

  if (after.terminal === 'draw') return 'It lets the game end in a draw.'
  if (mateAfter < 0 && mateBefore >= 0) return `It allows checkmate in ${movesWord(-mateAfter)}.`
  if (mateBefore > 0 && mateAfter <= 0) return `There was a forced checkmate in ${movesWord(mateBefore)}.`

  const best = playUci(before.fen, before.bestMoveUci)
  const reply = playUci(after.fen, after.bestMoveUci)

  if (reply?.captured && reply.captured !== 'p') {
    const hanging = biggestHangingPiece(after.fen)
    const taken = move.captured ? PIECE_VALUES[move.captured] : 0
    if (hanging && hanging.square === reply.to && hanging.loss - taken >= 1) {
      return `It loses material: the ${PIECE_NAMES[hanging.piece]} on ${hanging.square} can be taken with ${reply.san}.`
    }
  }

  if (best) {
    const swing = materialSwing(playLine(before.fen, before.bestLine.slice(0, 4)), move.color)
    if (best.captured && best.captured !== 'p' && swing >= 2) {
      return `It passes up the ${PIECE_NAMES[best.captured]} on ${best.to}.`
    }
    if (swing >= 2) return `It misses a line starting with ${best.san} that wins material.`
  }

  if (reply) {
    const swing = materialSwing(playLine(after.fen, after.bestLine.slice(0, 5)), reply.color)
    if (swing >= 2) return `${reply.san} is a strong answer that wins material.`
    return `${reply.san} is a strong answer.`
  }
  return ''
}

/** Explains one move the way a coach would, using only what the engine and board show. */
export function coachNote(
  review: MoveReview,
  move: Move,
  previous: Move | null,
  before: EvaluatedPosition,
  after: EvaluatedPosition,
): CoachNote {
  const title = TITLES[review.classification](review.san)
  const better = review.bestMoveSan ? ` ${review.bestMoveSan} was best.` : ''

  switch (review.classification) {
    case 'book':
      return {
        title,
        detail: review.opening ? `${review.opening.name} (${review.opening.eco}).` : 'This is known opening theory.',
      }
    case 'forced':
      return { title, detail: 'It was the only legal move.' }
    case 'brilliant': {
      const offered = findSacrifice(move)
      const piece = offered ? PIECE_NAMES[offered.piece] : 'piece'
      const mate = (after.eval.mate ?? 0) * (move.color === 'w' ? 1 : -1)
      const payoff = mate > 0 ? `to force checkmate in ${movesWord(mate)}` : 'and the engine agrees it works'
      return { title, detail: `It gives up the ${piece} ${payoff}.` }
    }
    case 'great':
      return { title, detail: `It takes the chance the last move gave, and nothing else was as strong. ${describePraise(move, previous, after)}`.trim() }
    case 'best':
      return { title, detail: describePraise(move, previous, after) || 'The engine would have played the same.' }
    case 'excellent':
    case 'good': {
      const praise = describePraise(move, previous, after)
      return { title, detail: `${praise}${review.bestMoveSan ? ` ${review.bestMoveSan} was slightly better.` : ''}`.trim() }
    }
    case 'tricky': {
      const threat = findThreat(move)
      const offered = findSacrifice(move)
      const problem =
        threat === 'mate' ? 'Threatening mate' : threat === 'fork' ? 'Attacking two things at once' : `Offering the ${offered ? PIECE_NAMES[offered.piece] : 'piece'}`
      return { title, detail: `${problem} sets a problem with only one good answer, though it isn’t the strongest.${better}` }
    }
    case 'miss':
      return { title, detail: `There was a chance to take over the game here. ${describeSlip(move, before, after)}${better}` }
    default:
      return { title, detail: `${describeSlip(move, before, after)}${better}`.trim() }
  }
}
