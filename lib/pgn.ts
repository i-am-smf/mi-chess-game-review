import { Chess } from 'chess.js'

import type { GamePayload } from './game-types'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const RESULTS = new Set(['1-0', '0-1', '1/2-1/2'])
const MAX_TEXT_LENGTH = 100_000
const MAX_PLIES = 1200

// Headers that describe a site's live position rather than the game itself.
const SKIP_HEADERS = new Set(['SetUp', 'FEN', 'CurrentPosition', 'Link', 'StartTime', 'EndDate', 'EndTime', 'UTCDate', 'UTCTime', 'Timezone'])
const HEADER_ORDER = [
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

/** Seconds as PGN writes them: 0:02:59.5. */
function clockNote(seconds: number): string {
  const tenths = Math.round(seconds * 10)
  const pad = (value: number) => String(value).padStart(2, '0')
  const whole = Math.floor(tenths / 10)
  const fraction = tenths % 10 ? `.${tenths % 10}` : ''
  return `${Math.floor(whole / 3600)}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}${fraction}`
}

export function buildPgn(headers: Record<string, string>, moves: string[], result: string | undefined, clocks?: number[]): string {
  const lines: string[] = []
  const ordered = [...HEADER_ORDER, ...Object.keys(headers).filter((key) => !HEADER_ORDER.includes(key))]

  for (const key of ordered) {
    const value = headers[key]
    if (SKIP_HEADERS.has(key) || value === undefined || value === '') continue
    lines.push(`[${key} "${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`)
  }

  const movetext: string[] = []
  moves.forEach((san, index) => {
    if (index % 2 === 0) movetext.push(`${index / 2 + 1}.`)
    movetext.push(san)
    if (clocks) movetext.push(`{[%clk ${clockNote(clocks[index])}]}`)
  })
  if (result) movetext.push(result)

  return `${lines.join('\n')}\n\n${movetext.join(' ')}\n`
}

/** Turns a Chess.com opening link into a readable name. */
export function openingNameFromUrl(ecoUrl: string | undefined): string | null {
  if (!ecoUrl) return null
  try {
    const slug = ecoUrl.split('/').filter(Boolean).pop()
    return slug ? decodeURIComponent(slug).replace(/-/g, ' ') : null
  } catch {
    return null
  }
}

/** Reads the PGN TimeControl header: seconds, seconds+increment, or moves/seconds for daily games. */
export function timeControlFromHeader(value: string | undefined): string {
  const daily = /^1\/(\d+)$/.exec(value ?? '')
  if (daily) {
    const days = Math.max(1, Math.round(Number(daily[1]) / 86400))
    return `${days} ${days === 1 ? 'day' : 'days'} per move`
  }
  const live = /^(\d+)(?:\+(\d+))?$/.exec(value ?? '')
  if (!live) return ''
  const minutes = Number(live[1]) / 60
  const label = Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1)
  return Number(live[2] ?? 0) > 0 ? `${label}+${live[2]} min` : `${label} min`
}

function readHeaders(text: string): { headers: Record<string, string>; body: string } {
  const headers: Record<string, string> = {}
  const body = text.replace(/^[ \t]*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\][ \t]*$/gm, (_, key: string, value: string) => {
    headers[key] ??= value.replace(/\\(["\\])/g, '$1')
    return ' '
  })
  return { headers, body }
}

/** Reads the [%clk] notes; side lines or missing clocks make them unusable. */
export function clocksFrom(text: string, moveCount: number): number[] | undefined {
  const clocks = [...text.matchAll(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map(
    ([, hours, minutes, seconds]) => Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds),
  )
  return clocks.length > 0 && clocks.length === moveCount ? clocks : undefined
}

/** Drops comments and side lines, which can be nested. */
function mainLineOf(body: string): string {
  let depth = 0
  let kept = ''
  const text = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ')
  for (const character of text) {
    if (character === '(') depth += 1
    else if (character === ')') depth = Math.max(0, depth - 1)
    else if (depth === 0) kept += character
  }
  return kept
}

const FIGURINES: Record<string, string> = {
  '♔': 'K', '♕': 'Q', '♖': 'R', '♗': 'B', '♘': 'N', '♙': '',
  '♚': 'K', '♛': 'Q', '♜': 'R', '♝': 'B', '♞': 'N', '♟': '',
}

function tokensOf(mainLine: string): string[] {
  return mainLine
    .replace(/[♔-♟]\uFE0E?/g, (figurine) => FIGURINES[figurine[0]] ?? '')
    .replace(/[–—−]/g, '-')
    .replace(/½/g, '1/2')
    .replace(/\b\d+(?::\d+)+(?:\.\d+)?/g, ' ')
    .replace(/\be\.p\.?/g, ' ')
    .replace(/\b\d+\s*(?:\.+|…)/g, ' ')
    .split(/[\s,]+/)
    .map((token) => token.replace(/^[.…]+/, '').replace(/[!?]+$/, ''))
    .filter(
      (token) =>
        token !== '' &&
        token !== '*' &&
        !token.startsWith('$') &&
        // Bare numbers are move numbers or seconds copied along with a move list.
        !/^[+-]?\d+(?:[.:]\d+)*s?$/.test(token),
    )
}

function playToken(chess: Chess, token: string): string | null {
  const castled = token.replace(/^[0oO]-[0oO]-[0oO]/, 'O-O-O').replace(/^[0oO]-[0oO](?!-)/, 'O-O')
  try {
    return chess.move(castled, { strict: false }).san
  } catch {
    // Not standard notation; it may be coordinates such as e2e4 or e7-e8=Q.
  }
  const squares = /^([a-h][1-8])[-x]?([a-h][1-8])=?([qrbn])?[+#]?$/i.exec(token)
  if (!squares) return null
  try {
    const [, from, to, promotion] = squares
    return chess.move({
      from: from.toLowerCase(),
      to: to.toLowerCase(),
      promotion: promotion?.toLowerCase(),
    }).san
  } catch {
    return null
  }
}

export type ParsedMoves = { ok: true; game: GamePayload } | { ok: false; message: string }

const fail = (message: string): ParsedMoves => ({ ok: false, message })

/** Reads a PGN, or a plain list of moves with or without move numbers. */
export function parseMovesText(text: string): ParsedMoves {
  if (text.length > MAX_TEXT_LENGTH) {
    return fail('That’s too much text for one game. Paste a single game at a time.')
  }

  const { headers, body } = readHeaders(text.replace(/\r/g, ''))
  if (headers.FEN && headers.FEN !== START_FEN) {
    return fail('Games that start from a custom position or Chess960 setup aren’t supported yet.')
  }
  if (headers.Variant && !/^(standard|chess|from position)$/i.test(headers.Variant)) {
    return fail(`Only standard chess games can be reviewed right now, and this one is ${headers.Variant}.`)
  }

  const chess = new Chess()
  const moves: string[] = []
  let result: string | null = null

  for (const token of tokensOf(mainLineOf(body))) {
    if (RESULTS.has(token)) {
      result = token
      continue
    }
    if (result) return fail('That looks like more than one game. Paste a single game at a time.')
    const san = playToken(chess, token)
    if (!san) {
      if (moves.length === 0) {
        return fail('We couldn’t find a game in that. Paste a game link, a PGN, or moves like 1. e4 e5 2. Nf3 Nc6.')
      }
      const number = `${Math.floor(moves.length / 2) + 1}${moves.length % 2 === 0 ? '.' : '…'}`
      const shown = token.length > 20 ? `${token.slice(0, 20)}…` : token
      return fail(
        `Move ${number} “${shown}” isn’t legal in this game. If you copied the moves from a web page, piece letters may have been lost, so copy the PGN instead.`,
      )
    }
    moves.push(san)
    if (moves.length > MAX_PLIES) return fail('That game is too long to review.')
  }

  if (moves.length === 0) return fail('There are no moves in that text yet.')

  if (chess.isCheckmate()) result = moves.length % 2 === 1 ? '1-0' : '0-1'
  else if (chess.isStalemate() || chess.isInsufficientMaterial()) result = '1/2-1/2'
  const finalResult = result ?? (RESULTS.has(headers.Result) ? headers.Result : null)
  if (finalResult) headers.Result = finalResult

  const clocks = clocksFrom(body, moves.length)
  const link = [headers.Link, headers.Site].find((value) => /^https:\/\/(www\.)?(chess\.com|lichess\.org)\//.test(value ?? ''))

  return {
    ok: true,
    game: {
      id: 'pasted',
      kind: 'pasted',
      url: link ?? '',
      headers,
      moves,
      pgn: buildPgn(headers, moves, finalResult ?? '*', clocks),
      openingName: openingNameFromUrl(headers.ECOUrl) ?? (headers.Opening && headers.Opening !== '?' ? headers.Opening : null),
      timeControlLabel: timeControlFromHeader(headers.TimeControl),
      inProgress: false,
      clocks,
    },
  }
}
