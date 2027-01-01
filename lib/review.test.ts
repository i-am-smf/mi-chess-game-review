import { Chess } from 'chess.js'
import { describe, expect, it, vi } from 'vitest'

import type { EngineResult, StockfishEngine } from './engine'
import { buildGameModel, type GameModel } from './game-model'
import { loadOpeningBook } from './openings'
import { analyzeGame, estimateRating, formatEval, formatMoveLabel } from './review'
import { curveForRating, winPercentForWhite } from './win-chance'
import { findSacrifice, findThreat } from './tactics'

function gameOf(...moves: string[]): GameModel {
  const model = buildGameModel({
    id: '1',
    kind: 'live',
    url: 'https://www.chess.com/game/live/1',
    headers: {},
    moves,
    pgn: '',
    openingName: null,
    timeControlLabel: '10 min',
    inProgress: false,
  })
  if (!model) throw new Error('The test game has an illegal move.')
  return model
}

/** Stands in for Stockfish: answers call by call, from the side to move's point of view. */
function scriptedEngine(...results: Partial<EngineResult>[]) {
  const evaluate = vi.fn(async (): Promise<EngineResult> => {
    const next = results.shift()
    if (!next) throw new Error('The engine was asked for more positions than scripted.')
    return { cp: null, mate: null, bestMove: null, depth: 10, ...next }
  })
  return { engine: { evaluate } as unknown as StockfishEngine, evaluate }
}

/** Grades 1. e4 when the engine preferred 1. d4 and the evaluation fell by `loss` centipawns from equal. */
async function gradeOpeningMove(loss: number) {
  const { engine } = scriptedEngine({ cp: 0, bestMove: 'd2d4' }, { cp: loss })
  const analysis = await analyzeGame(gameOf('e4'), [engine], { presetKey: 'quick' })
  return analysis.moves[0]
}

describe('move grading', () => {
  // From an equal position, 2 / 5 / 10 / 20 points of winning chance are
  // about 22 / 55 / 110 / 230 centipawns.
  it.each([
    [0, 'excellent'],
    [20, 'excellent'],
    [24, 'good'],
    [50, 'good'],
    [60, 'inaccuracy'],
    [105, 'inaccuracy'],
    [115, 'mistake'],
    [225, 'mistake'],
    [235, 'blunder'],
    [900, 'blunder'],
  ])('grades a loss of %i centipawns as %s', async (loss, expected) => {
    const move = await gradeOpeningMove(loss)
    expect(move.classification).toBe(expected)
    expect(move.cpLoss).toBe(loss)
  })

  it('grades the engine choice as best even when the next search scores it lower', async () => {
    const { engine } = scriptedEngine({ cp: 40, bestMove: 'e2e4' }, { cp: 100 })
    const { moves } = await analyzeGame(gameOf('e4'), [engine], { presetKey: 'quick' })
    expect(moves[0]).toMatchObject({ classification: 'best', bestMoveUci: 'e2e4', bestMoveSan: null })
  })

  it('names the move the engine preferred', async () => {
    const { engine } = scriptedEngine({ cp: 30, bestMove: 'g1f3' }, { cp: 100 })
    const { moves } = await analyzeGame(gameOf('e4'), [engine], { presetKey: 'quick' })
    expect(moves[0]).toMatchObject({ bestMoveUci: 'g1f3', bestMoveSan: 'Nf3' })
  })

  it('does not penalise a move that improves the evaluation', async () => {
    const move = await gradeOpeningMove(-80)
    expect(move).toMatchObject({ winLoss: 0, cpLoss: 0, classification: 'excellent' })
  })

  it('charges Black, not White, for a Black blunder', async () => {
    const { engine } = scriptedEngine(
      { cp: 0, bestMove: 'e2e4' },
      { cp: 0, bestMove: 'e7e5' },
      { cp: 500 },
    )
    const { white, black, moves } = await analyzeGame(gameOf('e4', 'g5'), [engine], { presetKey: 'quick' })
    expect(moves[1]).toMatchObject({ color: 'b', classification: 'blunder', cpLoss: 500 })
    expect(white).toMatchObject({ moves: 1, blunders: 0, accuracy: 100 })
    expect(black).toMatchObject({ moves: 1, blunders: 1 })
    expect(black.counts.blunder).toBe(1)
    expect(black.accuracy).toBeLessThan(50)
  })

  it('treats walking into a forced mate as a blunder', async () => {
    // 1. f3 e5 2. g4 allows Qh4#.
    const { engine } = scriptedEngine(
      { cp: 0, bestMove: 'e2e4' },
      { cp: 0, bestMove: 'e7e5' },
      { cp: 0, bestMove: 'e2e4' },
      { mate: 1, bestMove: 'd8h4' },
    )
    const { moves, positions, black } = await analyzeGame(gameOf('f3', 'e5', 'g4', 'Qh4#'), [engine], {
      presetKey: 'quick',
    })
    expect(moves[2].classification).toBe('blunder')
    expect(moves[3]).toMatchObject({ classification: 'best', winLoss: 0 })
    expect(positions[4]).toMatchObject({ terminal: 'checkmate', eval: { cp: null, mate: -1 } })
    expect(black.accuracy).toBe(100)
  })
})

describe('special grades', () => {
  /** Grades the last move of a line; `before` and `after` are from the side to move's point of view. */
  async function gradeLast(
    line: string,
    before: Partial<EngineResult>,
    after: Partial<EngineResult>,
    earlier: Partial<EngineResult> = { cp: 0 },
  ) {
    const moves = line.split(' ')
    const quiet = moves.slice(0, -1).map(() => ({ cp: 0 }))
    if (quiet.length > 0) quiet[quiet.length - 1] = earlier as { cp: number }
    const { engine } = scriptedEngine(...quiet, before, after)
    const analysis = await analyzeGame(gameOf(...moves), [engine], { presetKey: 'quick' })
    return analysis.moves[moves.length - 1].classification
  }
  const lines = (best: string, cp: number, second: string, secondCp: number) => ({
    cp,
    bestMove: best,
    lines: [
      { cp, mate: null, pv: [best] },
      { cp: secondCp, mate: null, pv: [second] },
    ],
  })
  const LEGAL = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6'

  it('calls a sound sacrifice brilliant', async () => {
    // Legal's trap: 5. Nxe5 leaves the queen to the bishop.
    expect(await gradeLast(`${LEGAL} Nxe5`, lines('f3e5', 250, 'd2d4', 60), { cp: -250 })).toBe('brilliant')
  })

  it('does not call a sacrifice brilliant when everything wins', async () => {
    expect(await gradeLast(`${LEGAL} Nxe5`, lines('f3e5', 900, 'd2d4', 800), { cp: -900 })).toBe('best')
  })

  it('calls the best answer to an opponent error great, but not an obvious recapture', async () => {
    const before = lines('g1f3', 20, 'b1c3', -50)
    expect(await gradeLast('e4 e5 Nf3', before, { cp: -20 }, { cp: 200, bestMove: 'g8f6' })).toBe('great')
    expect(await gradeLast('e4 e5 Nf3', before, { cp: -20 })).toBe('best')
    const recapture = lines('d8d5', 0, 'g8f6', -300)
    expect(await gradeLast('e4 d5 exd5 Qxd5', recapture, { cp: 0 }, { cp: 200, bestMove: 'b1c3' })).toBe('best')
  })

  it('calls it a miss when a gift from the opponent is not taken', async () => {
    const gift = [{ cp: 500, bestMove: 'b1c3' }, { cp: 0 }, { cp: 0 }] as const
    expect(await gradeLast('e4 e5 Nf3', gift[0], gift[1], gift[2])).toBe('miss')
    // Throwing the game away on top of that is still a blunder.
    expect(await gradeLast('e4 e5 Nf3', gift[0], { cp: 500 }, gift[2])).toBe('blunder')
  })

  it('calls a big drop a blunder only when it costs something concrete', async () => {
    const before = { cp: 50, bestMove: 'g1f3' }
    const reply = (pv: string[]) => ({ cp: 400, bestMove: pv[0], lines: [{ cp: 400, mate: null, pv }] })
    expect(await gradeLast('e4 e5 a3', before, reply(['d7d5', 'e4d5']))).toBe('mistake')
    expect(await gradeLast('e4 e5 Qg4', before, reply(['d7d5', 'b1c3', 'c8g4', 'f1c4']))).toBe('blunder')
    // The bishop is gone for two pawns here, and the line never shows more than that.
    const unsound = 'e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 O-O Bc5 Bxf7+'
    expect(await gradeLast(unsound, { cp: 100, bestMove: 'c2c3' }, reply(['e8f7', 'f3d4', 'c5d4', 'd1d4', 'c6d4', 'b1c3']))).toBe('blunder')
    expect(await gradeLast(unsound, { cp: 100, bestMove: 'c2c3' }, reply(['e8f7', 'f3d4']))).toBe('blunder')
  })

  it('calls a threat with only one good answer tricky', async () => {
    const before = { cp: 40, bestMove: 'g1f3' }
    const answers = (second: number) => lines('g7g6', 0, 'd8e7', second)
    expect(await gradeLast('e4 e5 Bc4 Nc6 Qh5', before, answers(-150))).toBe('tricky')
    // With a second good answer, or no threat at all, it is an ordinary move.
    expect(await gradeLast('e4 e5 Bc4 Nc6 Qh5', before, answers(-20))).toBe('good')
    expect(await gradeLast('e4 e5 Bc4 Nc6 a3', before, answers(-150))).toBe('good')
  })

  it('recognizes forks, but not by a piece that can simply be taken', () => {
    const fork = (fen: string) => findThreat(new Chess(fen).move('Nc7+'))
    expect(fork('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1')).toBe('fork')
    expect(fork('r2qk3/8/8/3N4/8/8/8/4K3 w - - 0 1')).not.toBe('fork')
  })

  it('spots pieces left to be taken, and ignores even trades', () => {
    const last = (line: string) => gameOf(...line.split(' ')).moves.at(-1)!
    expect(findSacrifice(last(`${LEGAL} Nxe5`))).toMatchObject({ piece: 'q' })
    expect(findSacrifice(last('e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'))).toBeNull()
    // Stepping out of check leaves the knight on e5 to the queen, but not by choice.
    expect(findSacrifice(last('e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 O-O Bc5 Bxf7+ Kxf7 Ne5+ Nxe5 Qh5+ Kf8'))).toBeNull()
  })

  it('marks opening theory and names the opening', async () => {
    const book = await loadOpeningBook()
    const { engine } = scriptedEngine(...Array.from({ length: 7 }, () => ({ cp: 0 })))
    const analysis = await analyzeGame(gameOf('e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'h5'), [engine], { presetKey: 'quick', book })
    expect(analysis.moves.map((move) => move.classification)).toEqual(['book', 'book', 'book', 'book', 'book', 'excellent'])
    expect(analysis.opening).toEqual({ eco: 'C60', name: 'Ruy Lopez' })
  })

  it('estimates a rating only when there is enough to go on', () => {
    expect(estimateRating(80, 30, null)).toBe(1500)
    // Game ratings Chess.com gave next to these accuracies: 2300, 1700 and 2050.
    expect(estimateRating(86.95, 39, 1982)).toBe(2300)
    expect(estimateRating(72.83, 38, 1982)).toBe(1700)
    expect(estimateRating(81.49, 35, 1880)).toBe(2000)
    expect(estimateRating(40, 30, 1900)).toBe(1150)
    expect(estimateRating(100, 30, null)).toBe(3300)
    expect(estimateRating(99, 4, 1500)).toBeNull()
  })
})

describe('analyzeGame', () => {
  it('splits the game between engines and keeps positions in order', async () => {
    const engineFor = (cp: number) => ({ evaluate: vi.fn(async () => ({ cp, mate: null, bestMove: null, depth: 1 })) })
    const engines = [engineFor(0), engineFor(10)]
    const { positions } = await analyzeGame(gameOf('e4', 'e5', 'Nf3'), engines as unknown as StockfishEngine[], { presetKey: 'quick' })
    expect(positions.map((position) => position.eval.cp)).toEqual([0, -0, 10, -10])
  })

  it('scores a stalemate as equal without asking the engine', async () => {
    // Sam Loyd's ten-move stalemate; White gives up a winning position.
    const model = gameOf(
      'e3', 'a5', 'Qh5', 'Ra6', 'Qxa5', 'h5', 'h4', 'Rah6', 'Qxc7', 'f6',
      'Qxd7+', 'Kf7', 'Qxb7', 'Qd3', 'Qxb8', 'Qh7', 'Qxc8', 'Kg6', 'Qe6',
    )
    const { engine, evaluate } = scriptedEngine(
      ...model.moves.map((move) => ({ cp: move.color === 'w' ? 800 : -800 })),
    )
    const { positions, moves } = await analyzeGame(model, [engine], { presetKey: 'quick' })
    expect(positions[19]).toMatchObject({ terminal: 'draw', eval: { cp: 0, mate: null } })
    expect(moves[18].classification).toBe('blunder')
    expect(evaluate).toHaveBeenCalledTimes(19)
  })

  it('uses the chosen preset and reports progress for every position', async () => {
    const { engine, evaluate } = scriptedEngine({ cp: 0 }, { cp: 0 })
    const onProgress = vi.fn()
    await analyzeGame(gameOf('e4'), [engine], { presetKey: 'deep', onProgress })
    expect(evaluate).toHaveBeenCalledWith(expect.any(String), { depth: 20, movetime: 3500 })
    expect(onProgress.mock.calls).toEqual([
      [{ done: 1, total: 2 }],
      [{ done: 2, total: 2 }],
    ])
  })

  it('stops when asked to abort', async () => {
    const { engine, evaluate } = scriptedEngine()
    await expect(
      analyzeGame(gameOf('e4'), [engine], { presetKey: 'quick', shouldAbort: () => true }),
    ).rejects.toThrow('Analysis aborted')
    expect(evaluate).not.toHaveBeenCalled()
  })

  it('leaves accuracy empty for a player who has not moved', async () => {
    const { engine } = scriptedEngine({ cp: 0 }, { cp: 0 })
    const { black } = await analyzeGame(gameOf('e4'), [engine], { presetKey: 'quick' })
    expect(black).toMatchObject({ moves: 0, accuracy: null })
  })
})

describe('evaluation display', () => {
  it('makes the same advantage worth more to a stronger player', () => {
    const at = (rating: number | null) => winPercentForWhite({ cp: 200, mate: null }, curveForRating(rating))
    expect(at(600)).toBeLessThan(at(1900))
    expect(at(3000)).toBeGreaterThan(at(1900))
    expect(at(null)).toBe(at(1900))
  })

  it('converts evaluations to White winning chances', () => {
    expect(winPercentForWhite({ cp: 0, mate: null })).toBe(50)
    expect(winPercentForWhite({ cp: 100, mate: null })).toBeCloseTo(59.1, 1)
    expect(winPercentForWhite({ cp: -100, mate: null })).toBeCloseTo(40.9, 1)
    expect(winPercentForWhite({ cp: null, mate: 3 })).toBe(100)
    expect(winPercentForWhite({ cp: null, mate: -3 })).toBe(0)
  })

  it.each([
    [{ cp: 0, mate: null }, '0.0'],
    [{ cp: -3, mate: null }, '0.0'],
    [{ cp: 130, mate: null }, '+1.3'],
    [{ cp: -250, mate: null }, '−2.5'],
    [{ cp: 1200, mate: null }, '+12'],
    [{ cp: null, mate: 3 }, 'M3'],
    [{ cp: null, mate: -2 }, '−M2'],
  ])('formats %o as %s', (evaluation, text) => {
    expect(formatEval(evaluation)).toBe(text)
  })

  it('labels White and Black moves', () => {
    expect(formatMoveLabel({ moveNumber: 4, color: 'w', san: 'Nf3' })).toBe('4. Nf3')
    expect(formatMoveLabel({ moveNumber: 4, color: 'b', san: 'Nc6' })).toBe('4… Nc6')
  })
})
