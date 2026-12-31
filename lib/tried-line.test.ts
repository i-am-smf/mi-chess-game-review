import { describe, expect, it } from 'vitest'

import { buildGameModel } from './game-model'
import type { EvaluatedPosition, GameAnalysis } from './review'
import { playUci } from './tactics'
import { extendLine, lineFens, reviewLine, type TriedLine } from './tried-line'

const model = buildGameModel({
  id: '1', kind: 'live', url: '', headers: {}, moves: ['e4', 'e5', 'Nf3'], pgn: '',
  openingName: null, timeControlLabel: '', inProgress: false,
})!

const evaluated = (fen: string, cp: number, best: string | null = null): EvaluatedPosition => ({
  fen, sideToMove: fen.split(' ')[1] as 'w' | 'b', eval: { cp, mate: null }, bestMoveUci: best,
  bestMoveSan: playUci(fen, best)?.san ?? null, bestLine: best ? [best] : [], runnerUp: null,
  legalMoves: 20, terminal: null, reachedDepth: 16,
})
// Only the losses of the game's own moves are read.
const analysis = { moves: [{ winLoss: 0 }, { winLoss: 0 }, { winLoss: 0 }] } as unknown as GameAnalysis

/** Tries moves after 1. e4 e5. */
function tryMoves(...ucis: string[]): TriedLine {
  return ucis.reduce<TriedLine>((line, uci) => {
    return extendLine(line, playUci(lineFens(line, model)[line.step], uci)!)
  }, { rootPly: 2, moves: [], step: 0 })
}

describe('trying moves', () => {
  it('steps along the line when the same move is played again, and branches otherwise', () => {
    const line = { ...tryMoves('f1c4', 'g8f6', 'd2d3'), step: 1 }
    expect(extendLine(line, line.moves[1])).toMatchObject({ step: 2, moves: { length: 3 } })
    const other = extendLine(line, playUci(line.moves[0].after, 'b8c6')!)
    expect(other.moves.map((move) => move.san)).toEqual(['Bc4', 'Nc6'])
    expect(other.step).toBe(2)
  })

  it('grades tried moves for the side that made them, and waits for missing evaluations', () => {
    const line = tryMoves('d1h5', 'g7g6', 'h5e5')
    const fens = lineFens(line, model)
    const known = new Map([
      [fens[0], evaluated(fens[0], 30, 'g1f3')],
      [fens[1], evaluated(fens[1], 0, 'b8c6')],
      [fens[2], evaluated(fens[2], 700, 'h5e5')],
    ])
    const reviews = reviewLine(line, model, analysis, (fen) => known.get(fen), null)
    expect(reviews[0]).toMatchObject({ ply: 3, moveNumber: 2, color: 'w', classification: 'good', bestMoveSan: 'Nf3' })
    expect(reviews[1]).toMatchObject({ ply: 4, color: 'b', classification: 'blunder' })
    expect(reviews[2]).toBeNull()
  })
})
