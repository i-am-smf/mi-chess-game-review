import { Chess, type Square } from 'chess.js'

import { COMPUTER_GAME_MESSAGE } from './game-link'
import type { GameErrorCode, GameKind, GamePayload, ParsedGameLink } from './game-types'
import { decodeTcn } from './tcn'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const REQUEST_TIMEOUT_MS = 9000
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

// Headers that describe chess.com's live position rather than the game itself.
const PGN_SKIP_HEADERS = new Set(['SetUp', 'FEN', 'CurrentPosition', 'Link', 'StartTime', 'EndDate', 'EndTime', 'UTCDate', 'UTCTime', 'Timezone'])
const PGN_HEADER_ORDER = [
  'Event',
  'Site',
  'Date',
  'White',
  'Black',
  'Result',
  'WhiteElo',
  'BlackElo',
  'TimeControl',
  'ECO',
  'ECOUrl',
  'Termination',
]

export class ChessComError extends Error {
  code: GameErrorCode
  status: number

  constructor(code: GameErrorCode, message: string, status: number) {
    super(message)
    this.name = 'ChessComError'
    this.code = code
    this.status = status
  }
}

type CallbackGame = {
  type?: string
  typeName?: string
  initialSetup?: string
  isFinished?: boolean
  moveList?: string
  daysPerTurn?: number
  baseTime1?: number
  timeIncrement1?: number
  timeControl?: { baseMs?: number }
  pgnHeaders?: Record<string, string | number | boolean | null>
}

type CallbackOutcome =
  | { status: 'ok'; game: CallbackGame }
  | { status: 'missing' }
  | { status: 'unavailable' }

function candidateKinds(kind: GameKind): GameKind[] {
  if (kind === 'live') return ['live', 'daily']
  if (kind === 'daily') return ['daily', 'live']
  // A computer game's number can belong to an unrelated live or daily game, so
  // it must never be looked up there.
  throw new ChessComError('unsupported_game', COMPUTER_GAME_MESSAGE, 422)
}

async function requestGame(kind: GameKind, id: string): Promise<CallbackOutcome> {
  const endpoint = `https://www.chess.com/callback/${kind}/game/${id}`
  try {
    const response = await fetch(endpoint, {
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
        Referer: `https://www.chess.com/game/${kind}/${id}`,
      },
    })
    const contentType = response.headers.get('content-type') ?? ''

    if (response.ok && contentType.includes('json')) {
      const data = (await response.json()) as { game?: CallbackGame }
      if (data?.game && typeof data.game === 'object') return { status: 'ok', game: data.game }
      return { status: 'missing' }
    }

    // chess.com answers unknown ids with JSON {"message":"Game is not found."}
    if (response.status === 404 && contentType.includes('json')) return { status: 'missing' }

    return { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  }
}

function normalizeHeaders(raw: CallbackGame['pgnHeaders']): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (value === null || value === undefined) continue
    headers[key] = String(value)
  }
  return headers
}

function decodeMoves(tcn: string): string[] {
  const decoded = decodeTcn(tcn)
  if (!decoded) {
    throw new ChessComError('unsupported_game', 'We couldn’t read the moves of this game. It may use a variant format that isn’t supported yet.', 422)
  }

  const chess = new Chess()
  const moves: string[] = []

  for (const move of decoded) {
    if (!move.from || move.drop) {
      throw new ChessComError('unsupported_game', 'This game uses variant moves that aren’t supported yet.', 422)
    }

    let played = tryPlay(chess, move.from, move.to, move.promotion)

    // Some games encode castling as the king landing on its own rook's square
    // (e8h8) instead of the usual king destination (e8g8).
    if (!played) {
      played = tryPlayAsCastling(chess, move.from, move.to)
    }

    if (!played) {
      throw new ChessComError('unsupported_game', 'We couldn’t decode the moves of this game. It may use a variant chess.com encodes differently.', 422)
    }
    moves.push(played.san)
  }

  return moves
}

function tryPlay(chess: Chess, from: string, to: string, promotion?: string) {
  try {
    return chess.move({ from, to, promotion })
  } catch {
    return null
  }
}

function tryPlayAsCastling(chess: Chess, from: string, to: string) {
  try {
    const king = chess.get(from as Square)
    if (!king || king.type !== 'k') return null
    if (to[1] !== from[1] || to[0] === from[0]) return null
    const rook = chess.get(to as Square)
    if (!rook || rook.type !== 'r' || rook.color !== king.color) return null
    const destinationFile = to[0] === 'h' ? 'g' : to[0] === 'a' ? 'c' : null
    if (!destinationFile) return null
    return chess.move({ from, to: `${destinationFile}${to[1]}` })
  } catch {
    return null
  }
}

function openingNameFromUrl(ecoUrl: string | undefined): string | null {
  if (!ecoUrl) return null
  try {
    const slug = ecoUrl.split('/').filter(Boolean).pop()
    if (!slug) return null
    return decodeURIComponent(slug).replace(/-/g, ' ')
  } catch {
    return null
  }
}

function formatTimeControl(game: CallbackGame, kind: GameKind): string {
  if (kind === 'daily' || game.daysPerTurn) {
    const days = game.daysPerTurn ?? 1
    return `${days} ${days === 1 ? 'day' : 'days'} per move`
  }
  const baseSeconds =
    typeof game.baseTime1 === 'number'
      ? game.baseTime1 / 10
      : typeof game.timeControl?.baseMs === 'number'
        ? game.timeControl.baseMs / 1000
        : null
  if (!baseSeconds) return 'Live'
  const minutes = baseSeconds / 60
  const minutesLabel = Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1)
  const increment = typeof game.timeIncrement1 === 'number' ? game.timeIncrement1 / 10 : 0
  return increment > 0 ? `${minutesLabel}+${increment} min` : `${minutesLabel} min`
}

function buildPgn(headers: Record<string, string>, moves: string[], result: string | undefined): string {
  const lines: string[] = []
  const ordered = [...PGN_HEADER_ORDER, ...Object.keys(headers).filter((key) => !PGN_HEADER_ORDER.includes(key))]
  const seen = new Set<string>()

  for (const key of ordered) {
    if (seen.has(key) || PGN_SKIP_HEADERS.has(key)) continue
    const value = headers[key]
    if (value === undefined || value === '') continue
    seen.add(key)
    lines.push(`[${key} "${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`)
  }

  const movetext: string[] = []
  moves.forEach((san, index) => {
    if (index % 2 === 0) movetext.push(`${index / 2 + 1}.`)
    movetext.push(san)
  })
  if (result) movetext.push(result)

  return `${lines.join('\n')}\n\n${movetext.join(' ')}\n`
}

export async function loadGame(link: ParsedGameLink): Promise<GamePayload> {
  let game: CallbackGame | null = null
  let sawUnavailable = false

  for (const kind of candidateKinds(link.kind)) {
    const outcome = await requestGame(kind, link.id)
    if (outcome.status === 'ok') {
      game = outcome.game
      break
    }
    if (outcome.status === 'unavailable') sawUnavailable = true
  }

  if (!game) {
    if (sawUnavailable) {
      throw new ChessComError('upstream_unavailable', 'Chess.com didn’t hand that game over just now. Give it a moment and try again.', 502)
    }
    throw new ChessComError('not_found', 'We couldn’t find that game on Chess.com. It may be private, deleted, or a game type we can’t fetch yet.', 404)
  }

  if (game.type && game.type !== 'chess') {
    const variant = game.typeName ?? game.type
    throw new ChessComError('unsupported_game', `Only standard chess games can be reviewed right now — this one is ${variant}.`, 422)
  }

  const headers = normalizeHeaders(game.pgnHeaders)
  const setup = game.initialSetup || headers.FEN
  if (setup && setup !== START_FEN) {
    throw new ChessComError('unsupported_game', 'Games that start from a custom position or Chess960 setup aren’t supported yet.', 422)
  }

  const moves = decodeMoves(game.moveList ?? '')
  if (moves.length === 0) {
    throw new ChessComError('not_found', 'This game doesn’t have any moves to review yet.', 422)
  }

  return {
    id: link.id,
    kind: link.kind,
    url: link.canonicalUrl,
    headers,
    moves,
    pgn: buildPgn(headers, moves, headers.Result),
    openingName: openingNameFromUrl(headers.ECOUrl),
    timeControlLabel: formatTimeControl(game, link.kind),
    inProgress: game.isFinished === false,
  }
}
