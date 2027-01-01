import { afterEach, describe, expect, it, vi } from 'vitest'

import { archiveMonths, findPublishedAccuracy } from './published-accuracy'
import { withPublishedAccuracy, type GameAnalysis } from './review'

const headers = { White: 'Ana', Date: '2026.12.18' }
const archive = { games: [
  { url: 'https://www.chess.com/game/live/7', accuracies: { white: 10, black: 20 } },
  { url: 'https://www.chess.com/game/live/17', accuracies: { white: 89.85, black: 81.49 } },
  { url: 'https://www.chess.com/game/live/18' },
] }

afterEach(() => vi.unstubAllGlobals())

describe('published accuracy', () => {
  it('looks in the month the game can have ended in', () => {
    expect(archiveMonths(headers)).toEqual(['2026/12'])
    expect(archiveMonths({ Date: '2026.12.31' })).toEqual(['2026/12', '2027/01'])
    expect(archiveMonths({ Date: '2026.05.02', EndDate: '2026.07.09' })).toEqual(['2026/07', '2026/05'])
    expect(archiveMonths({ Date: '????.??.??' })).toEqual([])
  })

  it('finds the exact game, and nothing when Chess.com has not scored it', async () => {
    const fetchMock = vi.fn(async () => Response.json(archive))
    vi.stubGlobal('fetch', fetchMock)
    expect(await findPublishedAccuracy('17', headers)).toEqual({ white: 89.85, black: 81.49 })
    expect(fetchMock).toHaveBeenCalledWith('https://api.chess.com/pub/player/ana/games/2026/12', expect.anything())
    expect(await findPublishedAccuracy('18', headers)).toBeUndefined()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await findPublishedAccuracy('17', headers)).toBeUndefined()
  })

  it('replaces our estimate and the rating based on it', () => {
    const side = { accuracy: 50, moves: 35, estimatedRating: 100 }
    const analysis = { white: side, black: side } as unknown as GameAnalysis
    const ratings = { white: { rating: 1881 }, black: { rating: 1880 } }
    expect(withPublishedAccuracy(analysis, ratings, undefined)).toBe(analysis)
    expect(withPublishedAccuracy(analysis, ratings, { white: 89.85, black: 81.49 })).toMatchObject({
      accuracySource: 'chess.com',
      white: { accuracy: 89.9, estimatedRating: 2350 },
      black: { accuracy: 81.5, estimatedRating: 2000 },
    })
  })
})
