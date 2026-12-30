import type { GameKind, ParsedGameLink } from './game-types'

const LINK_KINDS: GameKind[] = ['live', 'daily', 'computer']
const GAME_ID_PATTERN = /^\d{1,20}$/

export const INVALID_LINK_MESSAGE =
  'That doesn’t look like a Chess.com game link. Paste one like chess.com/game/live/123456789.'

export const COMPUTER_GAME_MESSAGE =
  'Games against the computer can’t be reviewed yet. Paste a link to a live or daily game instead.'

function toKind(value: string | undefined): GameKind | null {
  return value && LINK_KINDS.includes(value as GameKind) ? (value as GameKind) : null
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
  if (host !== 'chess.com') return null

  const segments = parsed.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.toLowerCase())

  let kind: GameKind | null = null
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

  if (!kind || !id) return null

  return {
    kind,
    id,
    canonicalUrl: `https://www.chess.com/game/${kind}/${id}`,
  }
}
