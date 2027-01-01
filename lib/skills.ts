import type { GameModel } from './game-model'
import type { Classification, EvaluatedPosition, GamePhase, MoveReview } from './review'
import { curveForRating, gameAccuracy, mean, moverWinPercent, usualAccuracy } from './win-chance'

// Chess.com grades Opening, Tactics, Strategy and more in its report, and says
// each one compares a player with others of the same rating. It hasn't said how
// it works them out, so the measures here are our own reading of what it says
// each skill covers.

export type Skill = 'opening' | 'tactics' | 'strategy' | 'endgame' | 'time'
export type SkillGrade = { grade: Classification; note: string }
export type SkillGrades = Record<Skill, SkillGrade | null>

export const SKILL_ORDER: Skill[] = ['opening', 'tactics', 'strategy', 'endgame', 'time']

type SkillInput = {
  /** One player's moves. */
  moves: MoveReview[]
  model: GameModel
  positions: EvaluatedPosition[]
  phases: GamePhase[]
  rating: number | null
}

const SCALE: Classification[] = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']

/** Picks the grade for the first limit the value reaches, from best to worst. */
const gradeFrom = (value: number, limits: number[]): Classification => {
  const index = limits.findIndex((limit) => value >= limit)
  return SCALE[index === -1 ? SCALE.length - 1 : index]
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** Too few moves say nothing about a skill. */
const MIN_MOVES = 4
/** Winning chance that hangs on finding the best move, for a position to count as tactical. */
const TACTICAL_GAP = 10

function gradeByAccuracy({ positions, rating }: SkillInput, moves: MoveReview[]): SkillGrade | null {
  if (moves.length < MIN_MOVES) return null
  const accuracy = gameAccuracy(moves, positions)!
  const difference = accuracy - usualAccuracy(rating ?? 1500)
  return {
    grade: gradeFrom(difference, [15, 7, -2, -8, -14]),
    note: `${Math.round(accuracy)}% accuracy over ${plural(moves.length, 'move')}`,
  }
}

function gradeTime({ moves, model }: SkillInput): SkillGrade | null {
  const clocks = model.payload.clocks
  const control = /^(\d+)(?:\+(\d+))?$/.exec(model.payload.headers.TimeControl ?? '')
  if (!clocks || clocks.length !== model.moves.length || !control || moves.length < 8) return null
  const [base, increment] = [Number(control[1]), Number(control[2] ?? 0)]

  const lostOnTime = /\bon time\b/i.test(model.termination ?? '') && model.resultTag === (moves[0].color === 'w' ? '0-1' : '1-0')
  if (lostOnTime) return { grade: 'blunder', note: 'lost on time' }

  const spent = moves.map(({ ply }) => Math.max(0, (clocks[ply - 3] ?? base) + increment - clocks[ply - 1]))
  const usual = mean(spent)
  const left = (move: MoveReview) => clocks[move.ply - 1] / base
  // Slips played faster than usual with plenty of time left, and moves made with the clock nearly gone.
  const hurried = moves.filter((move, index) => move.winLoss >= 10 && spent[index] < usual && left(move) > 0.25).length
  const scrambled = moves.filter((move) => left(move) < 0.1).length
  const reasons = [
    hurried > 0 ? `${plural(hurried, 'hurried slip')}` : '',
    scrambled > 0 ? `${plural(scrambled, 'move')} in time trouble` : '',
  ].filter(Boolean)
  const penalty = Math.min(4, hurried + Math.ceil((scrambled / moves.length) * 5))
  return { grade: SCALE[penalty], note: reasons.join(', ') || 'time well spread' }
}

/** Grades each side of one player's game, with the reason for the grade. */
export function gradeSkills(input: SkillInput): SkillGrades {
  const { moves, positions, phases, rating } = input
  const steepness = curveForRating(rating)
  const played = moves.filter((move) => move.classification !== 'book' && move.classification !== 'forced')
  const inPhase = (phase: GamePhase) => played.filter((move) => phases[move.ply - 1] === phase)

  const opening = moves.filter((move) => phases[move.ply - 1] === 'opening')
  const allBook = opening.length > 0 && opening.every((move) => move.classification === 'book')

  // A tactic is there to be found when one move is far better than the rest.
  const isChance = ({ ply, color }: MoveReview) => {
    const { eval: best, runnerUp } = positions[ply - 1]
    if (!runnerUp) return false
    return moverWinPercent(best, color, steepness) - moverWinPercent(runnerUp.eval, color, steepness) >= TACTICAL_GAP
  }
  const tactical = played.filter((move) => isChance(move) || move.winLoss >= 10)
  const found = tactical.filter((move) => move.winLoss < 5).length
  const quiet = played.filter((move) => !tactical.includes(move) && phases[move.ply - 1] !== 'endgame')

  return {
    opening: allBook ? { grade: 'book', note: 'all known theory' } : gradeByAccuracy(input, inPhase('opening')),
    tactics:
      tactical.length < 2
        ? null
        : {
            grade: gradeFrom(found / tactical.length, [0.9, 0.7, 0.5, 0.35, 0.2]),
            note: `handled ${found} of ${plural(tactical.length, 'critical moment')}`,
          },
    strategy: gradeByAccuracy(input, quiet),
    endgame: gradeByAccuracy(input, inPhase('endgame')),
    time: gradeTime(input),
  }
}
