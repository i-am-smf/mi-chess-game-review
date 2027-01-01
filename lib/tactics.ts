import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
}

/** Smallest net material loss, in pawns, that counts as giving up a piece. */
const SACRIFICE_LOSS = 2

function moveGain(move: Move): number {
  const captured = move.captured ? PIECE_VALUES[move.captured] : 0
  const promoted = move.promotion ? PIECE_VALUES[move.promotion] - PIECE_VALUES.p : 0
  return captured + promoted
}

/**
 * What the side to move wins by starting a capture sequence on one square, with
 * each side recapturing with its cheapest piece or stopping when that pays more.
 * Only legal captures count, so pins and checks are respected.
 */
function exchangeGain(board: Chess, square: Square): number {
  const captures = board.moves({ verbose: true }).filter((move) => move.to === square && move.captured)
  if (captures.length === 0) return 0
  const cheapest = captures.reduce((a, b) =>
    (PIECE_VALUES[b.piece] || 100) < (PIECE_VALUES[a.piece] || 100) ? b : a,
  )
  board.move(cheapest)
  const gain = moveGain(cheapest) - exchangeGain(board, square)
  board.undo()
  return Math.max(0, gain)
}

export type Hanging = { square: Square; piece: PieceSymbol; loss: number }

/** The piece (not pawn) the side to move can win the most from by capturing, if any. */
export function biggestHangingPiece(fen: string): Hanging | null {
  const board = new Chess(fen)
  const targets = new Map<Square, PieceSymbol>()
  for (const move of board.moves({ verbose: true })) {
    if (move.captured && move.captured !== 'p') targets.set(move.to, move.captured)
  }
  let worst: Hanging | null = null
  for (const [square, piece] of targets) {
    const loss = exchangeGain(board, square)
    if (loss > 0 && (!worst || loss > worst.loss)) worst = { square, piece, loss }
  }
  return worst
}

function netLoss(move: Move): { loss: number; hanging: Hanging | null } {
  const hanging = biggestHangingPiece(move.after)
  return { loss: (hanging?.loss ?? 0) - moveGain(move), hanging }
}

/**
 * The piece a move offers up, or null when it isn't a sacrifice. A piece that
 * was lost whatever the player did is not a sacrifice.
 */
export function findSacrifice(move: Move): Hanging | null {
  // A king stepping out of check leaves pieces behind because it has to.
  if (move.piece === 'k' && new Chess(move.before).inCheck()) return null
  const { loss, hanging } = netLoss(move)
  if (!hanging || loss < SACRIFICE_LOSS) return null
  const alternatives = new Chess(move.before).moves({ verbose: true })
  return alternatives.some((other) => netLoss(other).loss < SACRIFICE_LOSS) ? hanging : null
}

/** Plays a UCI move, returning null when it isn't legal in the position. */
export function playUci(fen: string, uci: string | null | undefined): Move | null {
  if (!uci) return null
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

/** Plays out an engine line until it ends or a move stops being legal. */
export function playLine(fen: string, line: string[]): Move[] {
  const played: Move[] = []
  let current = fen
  for (const uci of line) {
    const move = playUci(current, uci)
    if (!move) break
    played.push(move)
    current = move.after
  }
  return played
}

/** Knights, bishops, rooks and queens left on the board, both sides together. */
export function countPieces(fen: string): number {
  return (fen.split(' ')[0].match(/[nbrq]/gi) ?? []).length
}
