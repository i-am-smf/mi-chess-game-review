import { describe, expect, it } from 'vitest'

import { buildGameModel } from './game-model'
import type { GamePayload } from './game-types'
import { parseMovesText } from './pgn'
import type { GameAnalysis } from './review'
import { matchesSearch, reviewIdFor, summarizeReview } from './saved-reviews'

function pasted(text: string): GamePayload {
  const parsed = parseMovesText(text)
  if (!parsed.ok) throw new Error(parsed.message)
  return parsed.game
}

const HEADERS = '[White "Ana"]\n[Black "Ben"]\n[WhiteElo "1500"]\n[Date "2026.12.30"]\n\n'

describe('reviewIdFor', () => {
  it('uses the site’s own id for linked games', () => {
    expect(reviewIdFor({ ...pasted('1. e4 e5'), kind: 'live', id: '123' })).toBe('live-123')
  })

  it('gives a pasted game the same id however it was typed', () => {
    expect(reviewIdFor(pasted('1. e4 e5 2. Nf3'))).toBe(reviewIdFor(pasted('e4 e5 Nf3')))
  })

  it('tells pasted games apart by moves and by players', () => {
    const ids = ['1. e4 e5', '1. e4 c5', `${HEADERS}1. e4 e5`].map((text) => reviewIdFor(pasted(text)))
    expect(new Set(ids).size).toBe(3)
  })
})

describe('summaries', () => {
  const model = buildGameModel(pasted(`${HEADERS}1. e4 e5 2. Nf3 1-0`))!
  const analysis = {
    presetKey: 'quick',
    opening: { eco: 'C40', name: 'King’s Knight Opening' },
    white: { accuracy: 91.2 },
    black: { accuracy: null },
  } as unknown as GameAnalysis
  const summary = summarizeReview(model, analysis, 5)

  it('keeps what the list shows', () => {
    expect(summary).toMatchObject({
      reviewedAt: 5,
      presetKey: 'quick',
      white: { name: 'Ana', rating: 1500, accuracy: 91.2 },
      black: { name: 'Ben', rating: null, accuracy: null },
      resultTag: '1-0',
      dateLabel: 'Dec 30, 2026',
      openingName: 'King’s Knight Opening',
      moveCount: 2,
    })
  })

  it('finds games by any mix of player, opening and date', () => {
    expect(matchesSearch(summary, 'ben knight')).toBe(true)
    expect(matchesSearch(summary, '')).toBe(true)
    expect(matchesSearch(summary, 'ana sicilian')).toBe(false)
  })
})
