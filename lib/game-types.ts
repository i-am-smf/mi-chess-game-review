export type ChessComKind = 'live' | 'daily' | 'computer'

export type GameKind = ChessComKind | 'lichess'

export type ParsedGameLink = {
  kind: GameKind
  id: string
  canonicalUrl: string
}

export type GameErrorCode =
  | 'invalid_link'
  | 'not_found'
  | 'unsupported_game'
  | 'upstream_unavailable'

export type GamePayload = {
  id: string
  kind: GameKind | 'pasted'
  /** Where the game can be opened; empty for pasted moves that don't say. */
  url: string
  headers: Record<string, string>
  moves: string[]
  pgn: string
  openingName: string | null
  timeControlLabel: string
  inProgress: boolean
  /** The accuracy Chess.com gave this game, when it has been reviewed there. */
  publishedAccuracy?: { white: number; black: number }
  /** Seconds left on the mover's clock after each move, when every move has one. */
  clocks?: number[]
}
