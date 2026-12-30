import type { ChessComKind, ParsedGameLink } from './game-types'

const LINK_KINDS: ChessComKind[] = ['live', 'daily', 'computer']
const GAME_ID_PATTERN = /^\d{1,20}$/

export const INVALID_LINK_MESSAGE =
  'That doesn’t look like a game link we can open. Paste a Chess.com or Lichess game link, or the game’s moves.'

export const COMPUTER_GAME_MESSAGE =
  'Chess.com doesn’t share computer games by link. Open the game there, choose Share, copy the PGN and paste it here.'

function toKind(value: string | undefined): ChessComKind | null {
  return value && LINK_KINDS.includes(value as ChessComKind) ? (value as ChessComKind) : null
}

// Top-level Lichess pages whose names have the shape of a game id.
const LICHESS_PAGES = new Set(['analysis', 'training', 'practice', 'streamer', 'swiss', 'features'])

/** Game ids are 8 characters; the player's own link adds 4 more. */
function parseLichessPath(pathname: string): ParsedGameLink | null {
  const first = pathname.split('/').filter(Boolean)[0] ?? ''
  if (!/^(\w{8}|\w{12})$/.test(first) || LICHESS_PAGES.has(first)) return null
  const id = first.slice(0, 8)
  return { kind: 'lichess', id, canonicalUrl: `https://lichess.org/${id}` }
}

export function parseGameLink(raw: string): ParsedGameLink | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 512) return null

  let parsed: URL
  try {
    parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
  } catch {
    return null
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
  if (host === 'lichess.org') return parseLichessPath(parsed.pathname)
  if (host !== 'chess.com') return null

  const segments = parsed.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.toLowerCase())

  let kind: ChessComKind | null = null
  let id: string | null = null

  // /analysis/game/live/123 and /game/live/123 (daily, computer, and bare /game/123 too)
  const offset = segments[0] === 'analysis' && segments[1] === 'game' ? 1 : 0
  if (segments[offset] === 'game') {
    const maybeKind = toKind(segments[offset + 1])
    if (maybeKind && GAME_ID_PATTERN.test(segments[offset + 2] ?? '')) {
      kind = maybeKind
      id = segments[offset + 2]
    } else if (GAME_ID_PATTERN.test(segments[offset + 1] ?? '')) {
      kind = 'live'
      id = segments[offset + 1]
    }
  }

  // Older share links: /live/game/123 and /daily/game/123.
  if (!kind && segments[1] === 'game' && GAME_ID_PATTERN.test(segments[2] ?? '')) {
    kind = toKind(segments[0])
    id = segments[2]
  }

  if (!kind || !id) return null

  return {
    kind,
    id,
    canonicalUrl: `https://www.chess.com/game/${kind}/${id}`,
  }
}
