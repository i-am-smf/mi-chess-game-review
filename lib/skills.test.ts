import { describe, expect, it } from 'vitest'

import { buildGameModel } from './game-model'
import { clocksFrom } from './pgn'
import type { EvaluatedPosition, MoveReview } from './review'
import { gradeSkills } from './skills'

const sans = 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'.split(' ')

/** White's side of a 16-ply game with a minute each; `slips` lose 15 points, and clocks count down by `spent`. */
function grade({ slips = [], spent = () => 2, headers = {}, clocks = true }: {
  slips?: number[]
  spent?: (ply: number) => number
  headers?: Record<string, string>
  clocks?: boolean
}) {
  const left = { w: 60, b: 60 }
  const times = sans.map((_, index) => (left[index % 2 ? 'b' : 'w'] -= spent(index + 1)))
  const model = buildGameModel({
    id: '1', kind: 'live', url: '', headers: { TimeControl: '60', ...headers }, moves: sans, pgn: '',
    openingName: null, timeControlLabel: '', inProgress: false, clocks: clocks ? times : undefined,
  })!
  const positions = model.fens.map(() => ({ eval: { cp: 0, mate: null }, runnerUp: null }) as unknown as EvaluatedPosition)
  const moves = model.moves
    .map((move, index) => ({
      ply: index + 1, color: move.color, uci: 'a', bestMoveUci: 'b', classification: 'good', winLoss: slips.includes(index + 1) ? 15 : 0,
    }) as unknown as MoveReview)
    .filter((move) => move.color === 'w')
  return gradeSkills({ moves, model, positions, phases: sans.map(() => 'opening'), rating: 1500 })
}

describe('skill grades', () => {
  it('needs enough moves, and clocks for the time grade', () => {
    const skills = grade({ clocks: false })
    expect(skills).toMatchObject({ opening: { grade: 'best' }, tactics: null, endgame: null, time: null })
  })

  it('blames slips on hurry only when they were played fast', () => {
    expect(grade({}).time?.grade).toBe('best')
    expect(grade({ slips: [5], spent: (ply) => (ply === 5 ? 1 : 3) }).time).toEqual({ grade: 'excellent', note: '1 hurried slip' })
    expect(grade({ slips: [5], spent: (ply) => (ply === 5 ? 20 : 3) }).time?.grade).toBe('best')
  })

  it('counts time trouble and losing on time', () => {
    expect(grade({ spent: (ply) => (ply === 1 ? 50 : 1) }).time).toEqual({ grade: 'good', note: '3 moves in time trouble' })
    expect(grade({ headers: { Result: '0-1', Termination: 'B won on time' } }).time).toEqual({ grade: 'blunder', note: 'lost on time' })
  })

  it('counts a critical moment as handled when little was lost', () => {
    expect(grade({ slips: [3, 5] }).tactics).toMatchObject({ grade: 'blunder', note: 'handled 0 of 2 critical moments' })
  })

  it('reads clocks only when every move has one', () => {
    const text = '1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 1:02:59.5]}'
    expect(clocksFrom(text, 2)).toEqual([180, 3779.5])
    expect(clocksFrom(text, 3)).toBeUndefined()
  })
})
