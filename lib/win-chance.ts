import type { EvaluatedPosition, MoveReview } from './review'

/** An evaluation from White's point of view. */
export type EvalView = {
  cp: number | null
  mate: number | null
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/** The usual winning-chance curve, which fits players rated about 1900 on Chess.com. */
const WIN_CURVE_K = 0.00368208

/**
 * How steeply winning chances rise with the evaluation for a player. Chess.com
 * confirms its expected points depend on the player's rating but not by how
 * much. In about 1,500 Chess.com games, the same advantage was worth roughly a
 * third less at 600 than at 1900 and about twice as much above 3000; this
 * follows that trend a little more cautiously.
 */
export function curveForRating(rating: number | null): number {
  if (rating === null) return WIN_CURVE_K
  return WIN_CURVE_K * Math.exp(0.0004 * (clamp(rating, 400, 3200) - 1900))
}

/** White's expected score (0-100) for an evaluation. */
export function winPercentForWhite(ev: EvalView, steepness = WIN_CURVE_K): number {
  if (ev.mate !== null) return ev.mate > 0 ? 100 : 0
  return 100 / (1 + Math.exp(-steepness * clamp(ev.cp ?? 0, -1000, 1000)))
}

export function moverWinPercent(ev: EvalView, color: 'w' | 'b', steepness = WIN_CURVE_K): number {
  const white = winPercentForWhite(ev, steepness)
  return color === 'w' ? white : 100 - white
}

/** The accuracy usual for a player of this rating. */
export const usualAccuracy = (rating: number) => 79 + (rating - 1900) * 0.004

// Accuracy reads the evaluation on a flatter curve than the grades do: that
// matched Chess.com's published numbers better.
const ACCURACY_CURVE_K = 0.0025

/**
 * A player's accuracy, on Chess.com's scale. Chess.com keeps its formula
 * private; this curve was fitted to the accuracies it published for 25 games
 * between players rated 200 to 3400. Checked on games left out of the fit, it
 * lands about 2 points away on average and 6 in the worst case. It is tied to
 * the engine and the Balanced depth, so refit it when either changes.
 */
export function gameAccuracy(
  moves: Pick<MoveReview, 'ply' | 'color' | 'uci' | 'bestMoveUci'>[],
  positions: Pick<EvaluatedPosition, 'eval'>[],
): number | null {
  if (moves.length === 0) return null
  const kept = moves.map(({ ply, color, uci, bestMoveUci }) => {
    if (uci === bestMoveUci) return 1
    const chance = (ev: EvalView) => moverWinPercent(ev, color, ACCURACY_CURVE_K)
    const loss = chance(positions[ply - 1].eval) - chance(positions[ply].eval)
    return Math.exp(-0.05 * Math.max(0, loss))
  })
  return Math.round(clamp(213 * mean(kept) - 113, 5, 100) * 10) / 10
}
