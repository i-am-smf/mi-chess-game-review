// Chess.com packs the move list of a game into TCN, a two-character-per-move
// encoding. Each character is an index into this 80+ character alphabet, where
// indices 0-63 map to the board (a1 = 0, h1 = 7, a2 = 8, ... h8 = 63) and
// indices above 63 carry promotions and variant drops.
const ALPHABET =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?{~}(^)[_]@#$,./&-*++='
const PROMOTION_PIECES = 'qnrbkp'

export type TcnMove = {
  from?: string
  to: string
  promotion?: string
  drop?: string
}

function indexToSquare(index: number): string | null {
  if (!Number.isInteger(index) || index < 0 || index > 63) return null
  const file = index % 8
  const rank = Math.floor(index / 8) + 1
  return `${ALPHABET[file]}${rank}`
}

export function decodeTcn(tcn: string): TcnMove[] | null {
  if (tcn.length % 2 !== 0) return null
  const moves: TcnMove[] = []

  for (let i = 0; i < tcn.length; i += 2) {
    const fromCode = ALPHABET.indexOf(tcn[i])
    let toCode = ALPHABET.indexOf(tcn[i + 1])
    if (fromCode < 0 || toCode < 0) return null

    const move: TcnMove = { to: '' }

    if (toCode > 63) {
      const promotion = PROMOTION_PIECES[Math.floor((toCode - 64) / 3)]
      if (!promotion) return null
      move.promotion = promotion
      // Promotions encode a small offset around the pawn's forward square.
      const offset = ((toCode - 1) % 3) - 1
      toCode = fromCode + (fromCode < 16 ? -8 : 8) + offset
    }

    if (fromCode > 75) {
      const drop = PROMOTION_PIECES[fromCode - 79]
      if (!drop) return null
      move.drop = drop
    } else {
      const from = indexToSquare(fromCode)
      if (!from) return null
      move.from = from
    }

    const to = indexToSquare(toCode)
    if (!to) return null
    move.to = to
    moves.push(move)
  }

  return moves
}
