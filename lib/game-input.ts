import { COMPUTER_GAME_MESSAGE, INVALID_LINK_MESSAGE, parseGameLink } from './game-link'
import { parseMovesText } from './pgn'

export type GameInput = { ok: true; href: string } | { ok: false; message: string }

const LINK_PATTERN = /(?:https?:\/\/|www\.|\b(?:chess\.com|lichess\.org)\/)\S+/i

/** Works out whether pasted text is a game link or the game itself, and where its review lives. */
export function readGameInput(raw: string): GameInput {
  const text = raw.trim()
  if (!text) return { ok: false, message: 'Paste a game link or the moves of a game first.' }

  // A PGN can hold links in its headers and comments, so look for moves first.
  const hasMoves = /^\s*\[\w+\s+"/m.test(text) || /(?:^|\s)1\s*\.\s*[a-hNBRQKO♔-♟]/.test(text)
  const url = LINK_PATTERN.exec(text)?.[0].replace(/[)\].,;"'>]+$/, '')

  if (url && !hasMoves) {
    const link = parseGameLink(url)
    if (!link) return { ok: false, message: INVALID_LINK_MESSAGE }
    if (link.kind === 'computer') return { ok: false, message: COMPUTER_GAME_MESSAGE }
    return { ok: true, href: `/review?url=${encodeURIComponent(link.canonicalUrl)}` }
  }

  const parsed = parseMovesText(text)
  if (!parsed.ok) return parsed
  // The part after # never leaves the browser, so pasted games stay on the device.
  return { ok: true, href: `/review#pgn=${encodeURIComponent(parsed.game.pgn)}` }
}

export function pgnFromHash(hash: string): string | null {
  if (!hash.startsWith('#pgn=')) return null
  try {
    return decodeURIComponent(hash.slice('#pgn='.length))
  } catch {
    return null
  }
}
