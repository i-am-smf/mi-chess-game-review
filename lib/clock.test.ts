import { describe, expect, it } from 'vitest'

import { liveClocks } from './chesscom'
import { formatClock, timeLeft } from './clock'
import { parseMovesText } from './pgn'

describe('clocks', () => {
  const game = { clocks: [178, 175, 170], headers: { TimeControl: '180+2' }, moves: ['e4', 'e5', 'Nf3'] }

  it('keeps each player’s time from their own last move', () => {
    const at = (ply: number) => [timeLeft(game, 'white', ply), timeLeft(game, 'black', ply)]
    expect([0, 1, 2, 3].map(at)).toEqual([[180, 180], [178, 180], [178, 175], [170, 175]])
  })

  it('shows nothing when the times or the starting time are unknown', () => {
    expect(timeLeft({ ...game, clocks: undefined }, 'white', 1)).toBeNull()
    expect(timeLeft({ ...game, headers: {} }, 'white', 0)).toBeNull()
    expect(timeLeft({ ...game, headers: {} }, 'white', 1)).toBe(178)
    expect(timeLeft({ ...game, headers: { TimeControl: '1/86400' } }, 'black', 1)).toBe(86400)
  })

  it('reads Chess.com’s live times, which end with the other player’s clock', () => {
    expect(liveClocks('1800,1799,1785,1790', 3)).toEqual([180, 179.9, 178.5])
    expect(liveClocks('1800,1799', 3)).toBeUndefined()
    expect(liveClocks(undefined, 3)).toBeUndefined()
  })

  it('keeps the times of a pasted PGN when it is rebuilt', () => {
    const read = (text: string) => {
      const parsed = parseMovesText(text)
      return parsed.ok ? parsed.game : null
    }
    const first = read('1. e4 {[%clk 1:02:59.5]} 1... e5 {[%clk 0:00:09]} *')
    expect(first?.clocks).toEqual([3779.5, 9])
    expect(read(first?.pgn ?? '')?.clocks).toEqual([3779.5, 9])
  })

  it('reads like a chess clock', () => {
    expect([0, 9.3, 19.99, 20.9, 65, 600, 3729, 86400, 187200].map(formatClock)).toEqual([
      '0:00.0', '0:09.3', '0:19.9', '0:20', '1:05', '10:00', '1:02:09', '1d 0h', '2d 4h',
    ])
  })
})
