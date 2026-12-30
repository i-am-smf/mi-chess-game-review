import { Chess, type Move } from 'chess.js'

import type { GamePayload } from './game-types'

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const RESULT_TAGS = new Set(['1-0', '0-1', '1/2-1/2'])

export type PlayerInfo = {
  name: string
  rating: number | null
}

export type GameModel = {
  payload: GamePayload
  moves: Move[]
  /** fens[i] is the position after i plies (fens[0] is the start). */
  fens: string[]
  white: PlayerInfo
  black: PlayerInfo
  resultTag: string
  resultLabel: string
  termination: string | null
  dateLabel: string | null
  openingName: string | null
  timeControlLabel: string
}

function toRating(value: string | undefined): number | null {
  if (!value) return null
  const rating = Number.parseInt(value, 10)
  return Number.isFinite(rating) && rating > 0 ? rating : null
}

function formatDate(value: string | undefined): string | null {
  if (!value) return null
  const match = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match
  const monthName = MONTHS[Number(month) - 1]
  if (!monthName) return null
  return `${monthName} ${Number(day)}, ${year}`
}

function describeResult(tag: string): string {
  if (tag === '1-0') return 'White wins'
  if (tag === '0-1') return 'Black wins'
  if (tag === '1/2-1/2') return 'Draw'
  return 'No result given'
}

export function buildGameModel(payload: GamePayload): GameModel | null {
  const chess = new Chess()
  const moves: Move[] = []

  for (const san of payload.moves) {
    try {
      moves.push(chess.move(san))
    } catch {
      return null
    }
  }
  if (moves.length === 0) return null

  const headers = payload.headers
  const rawResult = headers.Result && RESULT_TAGS.has(headers.Result) ? headers.Result : '*'

  return {
    payload,
    moves,
    fens: [INITIAL_FEN, ...moves.map((move) => move.after)],
    white: { name: headers.White || 'White', rating: toRating(headers.WhiteElo) },
    black: { name: headers.Black || 'Black', rating: toRating(headers.BlackElo) },
    resultTag: rawResult,
    resultLabel: describeResult(rawResult),
    termination: headers.Termination || null,
    dateLabel: formatDate(headers.Date),
    openingName: payload.openingName,
    timeControlLabel: payload.timeControlLabel,
  }
}
