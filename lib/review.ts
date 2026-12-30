import { Chess } from 'chess.js'

import type { StockfishEngine, EngineScore } from './engine'
import type { GameModel } from './game-model'

export type Classification = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export type AnalysisPresetKey = 'quick' | 'balanced' | 'deep'

export type AnalysisPreset = {
  label: string
  depth: number
  movetime: number
  blurb: string
}

export const ANALYSIS_PRESETS: Record<AnalysisPresetKey, AnalysisPreset> = {
  quick: { label: 'Quick', depth: 10, movetime: 140, blurb: 'Depth 10 · fastest' },
  balanced: { label: 'Balanced', depth: 13, movetime: 350, blurb: 'Depth 13 · recommended' },
  deep: { label: 'Deep', depth: 16, movetime: 800, blurb: 'Depth 16 · slowest' },
}

export const PRESET_ORDER: AnalysisPresetKey[] = ['quick', 'balanced', 'deep']

export const CLASSIFICATION_ORDER: Classification[] = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder']

/** An evaluation from White's point of view. */
export type EvalView = {
  cp: number | null
  mate: number | null
}

export type EvaluatedPosition = {
  fen: string
  sideToMove: 'w' | 'b'
  eval: EvalView
  bestMoveUci: string | null
  bestMoveSan: string | null
  terminal: 'checkmate' | 'draw' | null
  reachedDepth: number | null
}

export type MoveReview = {
  /** 1-based ply index of the move. */
  ply: number
  moveNumber: number
  color: 'w' | 'b'
  san: string
  uci: string
  from: string
  to: string
  classification: Classification
  /** 0-100 accuracy of this move for the player who made it. */
  accuracy: number
  /** Win-probability points given up by this move. */
  winLoss: number
  /** Centipawns given up by this move (clamped at 0). */
  cpLoss: number
  /** Engine's preferred move, when it differs from the move played. */
  bestMoveSan: string | null
  bestMoveUci: string | null
}

export type PlayerReport = {
  accuracy: number | null
  counts: Record<Classification, number>
  moves: number
  blunders: number
}

export type GameAnalysis = {
  presetKey: AnalysisPresetKey
  positions: EvaluatedPosition[]
  moves: MoveReview[]
  white: PlayerReport
  black: PlayerReport
}

export type AnalysisProgress = {
  done: number
  total: number
  cached: boolean
}

const MATE_MAGNITUDE = 10000
const WIN_CURVE_K = 0.00368208

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** The engine reports from the side-to-move's view; flip it to White's view. */
function toWhiteView(score: EngineScore, sideToMove: 'w' | 'b'): EvalView {
  const sign = sideToMove === 'w' ? 1 : -1
  return {
    cp: score.cp === null ? null : score.cp * sign,
    mate: score.mate === null ? null : score.mate * sign,
  }
}

/** Evaluation in centipawns from the mover's point of view (mates become huge values). */
function moverCentipawns(ev: EvalView, color: 'w' | 'b'): number {
  const sign = color === 'w' ? 1 : -1
  if (ev.mate !== null) {
    const magnitude = MATE_MAGNITUDE - Math.min(50, Math.abs(ev.mate)) * 10
    return sign * Math.sign(ev.mate) * magnitude
  }
  return sign * (ev.cp ?? 0)
}

function winCurve(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-WIN_CURVE_K * cp)) - 1)
}

/** White's expected score (0-100) for an evaluation. */
export function winPercentForWhite(ev: EvalView): number {
  if (ev.mate !== null) return ev.mate > 0 ? 100 : 0
  return winCurve(clamp(ev.cp ?? 0, -1000, 1000))
}

function moverWinPercent(ev: EvalView, color: 'w' | 'b'): number {
  const white = winPercentForWhite(ev)
  return color === 'w' ? white : 100 - white
}

// Lichess' published accuracy curve, a well-known approximation of how close a
// move was to the engine's choice.
function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter)
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669
  return clamp(raw, 0, 100)
}

function classifyMove(playedUci: string, bestUci: string | null, winLoss: number, cpLoss: number): Classification {
  if (bestUci && playedUci === bestUci) return 'best'
  if (winLoss < 2 && cpLoss < 25) return 'excellent'
  if (winLoss < 5) return 'good'
  if (winLoss < 10) return 'inaccuracy'
  if (winLoss < 20) return 'mistake'
  return 'blunder'
}

async function evaluatePosition(
  fen: string,
  engine: StockfishEngine,
  preset: AnalysisPreset,
): Promise<EvaluatedPosition> {
  const sideToMove: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w'
  const board = new Chess(fen)

  if (board.isCheckmate()) {
    return {
      fen,
      sideToMove,
      eval: { cp: null, mate: sideToMove === 'w' ? -1 : 1 },
      bestMoveUci: null,
      bestMoveSan: null,
      terminal: 'checkmate',
      reachedDepth: null,
    }
  }

  if (board.isStalemate() || board.isInsufficientMaterial() || board.isDraw()) {
    return {
      fen,
      sideToMove,
      eval: { cp: 0, mate: null },
      bestMoveUci: null,
      bestMoveSan: null,
      terminal: 'draw',
      reachedDepth: null,
    }
  }

  const result = await engine.evaluate(fen, { depth: preset.depth, movetime: preset.movetime })
  let bestMoveSan: string | null = null

  if (result.bestMove) {
    try {
      const probe = new Chess(fen)
      const played = probe.move({
        from: result.bestMove.slice(0, 2),
        to: result.bestMove.slice(2, 4),
        promotion: result.bestMove.length > 4 ? result.bestMove[4] : undefined,
      })
      bestMoveSan = played.san
    } catch {
      bestMoveSan = null
    }
  }

  return {
    fen,
    sideToMove,
    eval: toWhiteView(result, sideToMove),
    bestMoveUci: result.bestMove,
    bestMoveSan,
    terminal: null,
    reachedDepth: result.depth,
  }
}

function emptyCounts(): Record<Classification, number> {
  return { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 }
}

export type AnalyzeOptions = {
  presetKey: AnalysisPresetKey
  onProgress?: (progress: AnalysisProgress) => void
  shouldAbort?: () => boolean
  /** Awaited between positions, so a pause holds the run with its finished results intact. */
  waitWhilePaused?: () => Promise<void>
}

export async function analyzeGame(
  model: GameModel,
  engine: StockfishEngine,
  options: AnalyzeOptions,
): Promise<GameAnalysis> {
  const preset = ANALYSIS_PRESETS[options.presetKey]
  const total = model.fens.length
  const positions: EvaluatedPosition[] = new Array(total)
  const cache = new Map<string, EvaluatedPosition>()
  let done = 0

  for (let index = 0; index < total; index += 1) {
    await options.waitWhilePaused?.()
    if (options.shouldAbort?.()) throw new Error('Analysis aborted')

    const fen = model.fens[index]
    const cached = cache.get(fen)

    if (cached) {
      positions[index] = cached
      done += 1
      options.onProgress?.({ done, total, cached: true })
      continue
    }

    const evaluated = await evaluatePosition(fen, engine, preset)
    cache.set(fen, evaluated)
    positions[index] = evaluated
    done += 1
    options.onProgress?.({ done, total, cached: false })
  }

  // A pause during the last search should hold the finished review back too.
  await options.waitWhilePaused?.()
  if (options.shouldAbort?.()) throw new Error('Analysis aborted')

  const whiteCounts = emptyCounts()
  const blackCounts = emptyCounts()
  let whiteAccuracy = 0
  let blackAccuracy = 0
  let whiteMoves = 0
  let blackMoves = 0

  const moves: MoveReview[] = model.moves.map((move, index) => {
    const color = move.color === 'b' ? 'b' : 'w'
    const before = positions[index]
    const after = positions[index + 1]
    const uci = `${move.from}${move.to}${move.promotion ?? ''}`

    const winBefore = moverWinPercent(before.eval, color)
    const winAfter = moverWinPercent(after.eval, color)
    const winLoss = Math.max(0, winBefore - winAfter)
    const cpLoss = Math.max(0, moverCentipawns(before.eval, color) - moverCentipawns(after.eval, color))
    const accuracy = moveAccuracy(winBefore, winAfter)
    const classification = classifyMove(uci, before.bestMoveUci, winLoss, cpLoss)

    if (color === 'w') {
      whiteCounts[classification] += 1
      whiteAccuracy += accuracy
      whiteMoves += 1
    } else {
      blackCounts[classification] += 1
      blackAccuracy += accuracy
      blackMoves += 1
    }

    const isEngineChoice = before.bestMoveUci === uci
    return {
      ply: index + 1,
      moveNumber: Math.floor(index / 2) + 1,
      color,
      san: move.san,
      uci,
      from: move.from,
      to: move.to,
      classification,
      accuracy,
      winLoss,
      cpLoss,
      bestMoveSan: isEngineChoice ? null : before.bestMoveSan,
      bestMoveUci: before.bestMoveUci,
    }
  })

  const report = (counts: Record<Classification, number>, accuracySum: number, moveCount: number): PlayerReport => ({
    accuracy: moveCount > 0 ? Math.round((accuracySum / moveCount) * 10) / 10 : null,
    counts,
    moves: moveCount,
    blunders: counts.blunder,
  })

  return {
    presetKey: options.presetKey,
    positions,
    moves,
    white: report(whiteCounts, whiteAccuracy, whiteMoves),
    black: report(blackCounts, blackAccuracy, blackMoves),
  }
}

export function formatEval(ev: EvalView): string {
  if (ev.mate !== null) {
    const distance = Math.abs(ev.mate)
    return ev.mate > 0 ? `M${distance}` : `−M${distance}`
  }
  const cp = ev.cp ?? 0
  const pawns = Math.abs(cp) / 100
  const text = pawns >= 10 ? pawns.toFixed(0) : pawns.toFixed(1)
  if (cp === 0) return '0.0'
  return cp > 0 ? `+${text}` : `−${text}`
}

export function formatMoveLabel(move: Pick<MoveReview, 'moveNumber' | 'color' | 'san'>): string {
  return move.color === 'w' ? `${move.moveNumber}. ${move.san}` : `${move.moveNumber}… ${move.san}`
}
