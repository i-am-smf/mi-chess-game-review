import { describe, expect, it, vi } from 'vitest'

import type { EngineResult, StockfishEngine } from './engine'
import { buildGameModel, type GameModel } from './game-model'
import { analyzeGame, formatEval, formatMoveLabel, winPercentForWhite } from './review'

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
  const analysis = await analyzeGame(gameOf('e4'), engine, { presetKey: 'quick' })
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
    const { moves } = await analyzeGame(gameOf('e4'), engine, { presetKey: 'quick' })
    expect(moves[0]).toMatchObject({ classification: 'best', bestMoveUci: 'e2e4', bestMoveSan: null })
  })

  it('names the move the engine preferred', async () => {
    const { engine } = scriptedEngine({ cp: 30, bestMove: 'g1f3' }, { cp: 100 })
    const { moves } = await analyzeGame(gameOf('e4'), engine, { presetKey: 'quick' })
    expect(moves[0]).toMatchObject({ bestMoveUci: 'g1f3', bestMoveSan: 'Nf3' })
  })

  it('does not penalise a move that improves the evaluation', async () => {
    const move = await gradeOpeningMove(-80)
    expect(move).toMatchObject({ winLoss: 0, cpLoss: 0, classification: 'excellent' })
    expect(move.accuracy).toBeCloseTo(100, 2)
  })

  it('charges Black, not White, for a Black blunder', async () => {
    const { engine } = scriptedEngine(
      { cp: 0, bestMove: 'e2e4' },
      { cp: 0, bestMove: 'e7e5' },
      { cp: 500 },
    )
    const { white, black, moves } = await analyzeGame(gameOf('e4', 'g5'), engine, { presetKey: 'quick' })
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
    const { moves, positions, black } = await analyzeGame(gameOf('f3', 'e5', 'g4', 'Qh4#'), engine, {
      presetKey: 'quick',
    })
    expect(moves[2].classification).toBe('blunder')
    expect(moves[3]).toMatchObject({ classification: 'best', winLoss: 0 })
    expect(positions[4]).toMatchObject({ terminal: 'checkmate', eval: { cp: null, mate: -1 } })
    expect(black.accuracy).toBe(100)
  })
})

describe('analyzeGame', () => {
  it('scores a stalemate as equal without asking the engine', async () => {
    // Sam Loyd's ten-move stalemate; White gives up a winning position.
    const model = gameOf(
      'e3', 'a5', 'Qh5', 'Ra6', 'Qxa5', 'h5', 'h4', 'Rah6', 'Qxc7', 'f6',
      'Qxd7+', 'Kf7', 'Qxb7', 'Qd3', 'Qxb8', 'Qh7', 'Qxc8', 'Kg6', 'Qe6',
    )
    const { engine, evaluate } = scriptedEngine(
      ...model.moves.map((move) => ({ cp: move.color === 'w' ? 800 : -800 })),
    )
    const { positions, moves } = await analyzeGame(model, engine, { presetKey: 'quick' })
    expect(positions[19]).toMatchObject({ terminal: 'draw', eval: { cp: 0, mate: null } })
    expect(moves[18].classification).toBe('blunder')
    expect(evaluate).toHaveBeenCalledTimes(19)
  })

  it('uses the chosen preset and reports progress for every position', async () => {
    const { engine, evaluate } = scriptedEngine({ cp: 0 }, { cp: 0 })
    const onProgress = vi.fn()
    await analyzeGame(gameOf('e4'), engine, { presetKey: 'deep', onProgress })
    expect(evaluate).toHaveBeenCalledWith(expect.any(String), { depth: 16, movetime: 800 })
    expect(onProgress.mock.calls).toEqual([
      [{ done: 1, total: 2, cached: false }],
      [{ done: 2, total: 2, cached: false }],
    ])
  })

  it('stops when asked to abort', async () => {
    const { engine, evaluate } = scriptedEngine()
    await expect(
      analyzeGame(gameOf('e4'), engine, { presetKey: 'quick', shouldAbort: () => true }),
    ).rejects.toThrow('Analysis aborted')
    expect(evaluate).not.toHaveBeenCalled()
  })

  it('leaves accuracy empty for a player who has not moved', async () => {
    const { engine } = scriptedEngine({ cp: 0 }, { cp: 0 })
    const { black } = await analyzeGame(gameOf('e4'), engine, { presetKey: 'quick' })
    expect(black).toMatchObject({ moves: 0, accuracy: null })
  })
})

describe('evaluation display', () => {
  it('converts evaluations to White winning chances', () => {
    expect(winPercentForWhite({ cp: 0, mate: null })).toBe(50)
    expect(winPercentForWhite({ cp: 100, mate: null })).toBeCloseTo(59.1, 1)
    expect(winPercentForWhite({ cp: -100, mate: null })).toBeCloseTo(40.9, 1)
    expect(winPercentForWhite({ cp: null, mate: 3 })).toBe(100)
    expect(winPercentForWhite({ cp: null, mate: -3 })).toBe(0)
  })

  it.each([
    [{ cp: 0, mate: null }, '0.0'],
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
