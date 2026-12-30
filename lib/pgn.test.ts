import { describe, expect, it } from 'vitest'

import { pgnFromHash, readGameInput } from './game-input'
import { parseGameLink } from './game-link'
import { parseMovesText, timeControlFromHeader } from './pgn'

function movesOf(text: string): string[] {
  const parsed = parseMovesText(text)
  if (!parsed.ok) throw new Error(parsed.message)
  return parsed.game.moves
}

describe('reading pasted moves', () => {
  const expected = ['e4', 'e5', 'Nf3', 'Nc6']

  it.each([
    ['numbered moves', '1. e4 e5 2. Nf3 Nc6'],
    ['no spaces after numbers', '1.e4 e5 2.Nf3 Nc6'],
    ['no numbers', 'e4 e5 Nf3 Nc6'],
    ['one move per line, with seconds spent', '1.\ne4\n0.1\ne5\n1.2s\n2.\nNf3\n0:05\nNc6\n1:05.3'],
    ['coordinates', 'e2e4 e7-e5 g1f3 b8c6'],
    ['comments, side lines and marks', '1. e4! {[%clk 0:03:00]} 1... e5 $1 (1... c5 (1... e6 2. d4) 2. Nf3) 2. Nf3 Nc6?! ; done'],
    ['figurines', '1. e4 e5 2. ♘f3 ♞c6'],
  ])('reads %s', (_, text) => {
    expect(movesOf(text)).toEqual(expected)
  })

  it('reads castling with zeros and promotions', () => {
    expect(movesOf('e4 e5 Nf3 Nc6 Bc4 Bc5 0-0').at(-1)).toBe('O-O')
    expect(movesOf('a4 b5 axb5 a6 bxa6 Nc6 a7 Rb8 a8=Q').at(-1)).toBe('a8=Q')
  })

  it('keeps players, result and time control from the headers', () => {
    const parsed = parseMovesText('[White "Ann \\"A\\" B"]\n[Black "Bo"]\n[Result "0-1"]\n[TimeControl "180+2"]\n\n1. e4 e5 0-1')
    expect(parsed).toMatchObject({
      ok: true,
      game: { headers: { White: 'Ann "A" B', Black: 'Bo', Result: '0-1' }, timeControlLabel: '3+2 min' },
    })
  })

  it('works out the result of a checkmate', () => {
    const parsed = parseMovesText('f3 e5 g4 Qh4')
    expect(parsed.ok && parsed.game.headers.Result).toBe('0-1')
  })

  it.each([
    ['an illegal move', '1. e4 e5 2. Ke3', '2. “Ke3”'],
    ['prose', 'hello there', 'couldn’t find a game'],
    ['two games', '1. e4 e5 1-0 1. d4 d5', 'more than one game'],
    ['a custom start', '[FEN "8/8/8/8/8/8/4K3/7k w - - 0 1"]\n\n1. Kf2', 'custom position'],
    ['a variant', '[Variant "Atomic"]\n\n1. e4', 'Atomic'],
  ])('explains %s', (_, text, message) => {
    const parsed = parseMovesText(text)
    expect(parsed.ok ? '' : parsed.message).toContain(message)
  })

  it('reads the time controls Chess.com writes', () => {
    expect(['600', '90', '1/86400', '1/259200', '-', undefined].map(timeControlFromHeader)).toEqual([
      '10 min', '1.5 min', '1 day per move', '3 days per move', '', '',
    ])
  })
})

describe('telling links from moves', () => {
  it('finds a link inside shared text', () => {
    expect(readGameInput('Check out this #chess game: A vs B - https://www.chess.com/live/game/123?username=a')).toEqual({
      ok: true,
      href: `/review?url=${encodeURIComponent('https://www.chess.com/game/live/123')}`,
    })
  })

  it('treats a PGN with links in its headers as moves, and restores it from the address', () => {
    const input = readGameInput('[Link "https://www.chess.com/game/live/123"]\n\n1. e4 e5 *')
    if (!input.ok) throw new Error(input.message)
    expect(pgnFromHash(input.href.replace('/review', ''))).toContain('1. e4 e5')
  })

  it('points computer games to their PGN', () => {
    const input = readGameInput('https://www.chess.com/game/computer/123')
    expect(input.ok ? '' : input.message).toContain('PGN')
  })

  it.each([
    ['https://lichess.org/q7ZvsdUF', 'q7ZvsdUF'],
    ['lichess.org/q7ZvsdUF/black#20', 'q7ZvsdUF'],
    ['https://lichess.org/q7ZvsdUFabcd', 'q7ZvsdUF'],
  ])('reads %s', (link, id) => {
    expect(parseGameLink(link)).toMatchObject({ kind: 'lichess', id })
  })

  it.each(['https://lichess.org/training', 'https://lichess.org/@/someone', 'https://chess.com.evil.test/game/live/1'])(
    'rejects %s',
    (link) => expect(parseGameLink(link)).toBeNull(),
  )
})
