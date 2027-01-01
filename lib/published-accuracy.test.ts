import { afterEach, describe, expect, it, vi } from 'vitest'

import { archiveMonths, findArchivedExtras } from './published-accuracy'
import { withPublishedAccuracy, type GameAnalysis } from './review'

const headers = { White: 'Ana', Date: '2026.12.18' }
const archive = { games: [
  { url: 'https://www.chess.com/game/live/7', accuracies: { white: 10, black: 20 } },
  { url: 'https://www.chess.com/game/live/17', accuracies: { white: 89.85, black: 81.49 }, pgn: '1. e4 {[%clk 0:01:00]} 1... e5 {[%clk 0:00:59.5]} *' },
  { url: 'https://www.chess.com/game/live/18' },
] }

afterEach(() => vi.unstubAllGlobals())

describe('published accuracy', () => {
  it('looks in the month the game can have ended in', () => {
    expect(archiveMonths(headers)).toEqual(['2026/12'])
    expect(archiveMonths({ Date: '2026.12.31' })).toEqual(['2026/12', '2027/01'])
    expect(archiveMonths({ Date: '2026.05.02', EndDate: '2026.07.09' })).toEqual(['2026/07', '2026/05'])
    expect(archiveMonths({ Date: '2027.01.01' })).toEqual(['2027/01', '2026/12'])
    expect(archiveMonths({ Date: '????.??.??' })).toEqual([])
  })

  it('finds the exact game, and nothing when Chess.com has not scored it', async () => {
    const fetchMock = vi.fn(async () => Response.json(archive))
    vi.stubGlobal('fetch', fetchMock)
    expect(await findArchivedExtras('17', headers, 2)).toEqual({ publishedAccuracy: { white: 89.85, black: 81.49 }, clocks: [60, 59.5] })
    expect(fetchMock).toHaveBeenCalledWith('https://api.chess.com/pub/player/ana/games/2026/12', expect.anything())
    expect(await findArchivedExtras('18', headers, 2)).toEqual({})
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await findArchivedExtras('17', headers, 2)).toEqual({})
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
