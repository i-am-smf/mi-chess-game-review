export type GameKind = 'live' | 'daily' | 'computer'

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
  kind: GameKind
  url: string
  headers: Record<string, string>
  moves: string[]
  pgn: string
  openingName: string | null
  timeControlLabel: string
  inProgress: boolean
}
