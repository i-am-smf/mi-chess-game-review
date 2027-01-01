import { Chess, type Move } from 'chess.js'

import type { StockfishEngine, EngineScore } from './engine'
import type { GameModel } from './game-model'
import type { Opening, OpeningBook } from './openings'
import { gradeSkills, type SkillGrades } from './skills'
import { countPieces, findSacrifice, findThreat, losesMaterial, playLine, playUci, winsMaterial } from './tactics'
import { clamp, curveForRating, gameAccuracy, moverWinPercent, usualAccuracy, type EvalView } from './win-chance'

export type Classification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'forced'
  | 'tricky'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'

export type AnalysisPresetKey = 'quick' | 'balanced' | 'deep'

export type AnalysisPreset = {
  label: string
  depth: number
  movetime: number
  blurb: string
}

export const ANALYSIS_PRESETS: Record<AnalysisPresetKey, AnalysisPreset> = {
  quick: { label: 'Quick', depth: 12, movetime: 300, blurb: 'Depth 12 · fastest' },
  balanced: { label: 'Balanced', depth: 16, movetime: 1200, blurb: 'Depth 16 · recommended' },
  deep: { label: 'Deep', depth: 20, movetime: 3500, blurb: 'Depth 20 · slowest' },
}

export const PRESET_ORDER: AnalysisPresetKey[] = ['quick', 'balanced', 'deep']

export const CLASSIFICATION_ORDER: Classification[] = [
  'brilliant',
  'great',
  'tricky',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
  'forced',
]

/** Chess.com's report has no row for forced moves; they count as best. */
export const countedAs = (grade: Classification): Classification => (grade === 'forced' ? 'best' : grade)

/** The moves worth stopping at when walking through a game. */
export const KEY_CLASSIFICATIONS: ReadonlySet<Classification> = new Set([
  'brilliant',
  'great',
  'tricky',
  'mistake',
  'miss',
  'blunder',
])

export type GamePhase = 'opening' | 'middlegame' | 'endgame'

export type EvaluatedPosition = {
  fen: string
  sideToMove: 'w' | 'b'
  eval: EvalView
  bestMoveUci: string | null
  bestMoveSan: string | null
  /** The engine's main line from here, in UCI notation. */
  bestLine: string[]
  /** The engine's second choice; null when it had only one move to offer. */
  runnerUp: { uci: string; eval: EvalView } | null
  legalMoves: number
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
  /** Win-probability points given up by this move. */
  winLoss: number
  /** Centipawns given up by this move (clamped at 0). */
  cpLoss: number
  /** Engine's preferred move, when it differs from the move played. */
  bestMoveSan: string | null
  bestMoveUci: string | null
  /** The named opening reached by this move, for book moves. */
  opening: Opening | null
}

export type PlayerReport = {
  accuracy: number | null
  counts: Record<Classification, number>
  moves: number
  blunders: number
  /** Rough rating this game looked like; null when there is too little to go on. */
  estimatedRating: number | null
  /** How the player did in each side of the game. */
  skills: SkillGrades
}

export type GameAnalysis = {
  presetKey: AnalysisPresetKey
  positions: EvaluatedPosition[]
  moves: MoveReview[]
  /** The last named opening the game passed through. */
  opening: Opening | null
  white: PlayerReport
  black: PlayerReport
  /** Set when the accuracies are Chess.com's own numbers instead of our estimate. */
  accuracySource?: 'chess.com'
}

export type AnalysisProgress = {
  done: number
  total: number
}

const MATE_MAGNITUDE = 10000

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

/** The published expected-points cutoffs: 0.02, 0.05, 0.10 and 0.20 of a point. */
function gradeByLoss(winLoss: number): Classification {
  if (winLoss < 2) return 'excellent'
  if (winLoss < 5) return 'good'
  if (winLoss < 10) return 'inaccuracy'
  if (winLoss < 20) return 'mistake'
  return 'blunder'
}

const WINNING = 65
const LOSING = 35
const COMPLETELY_WINNING = 90
/** Theory stops counting as theory once it gives away this much winning chance. */
const BOOK_MAX_LOSS = 5
/** Winning chance the opponent has to hand over for the answer to be a chance taken or missed. */
const CHANCE = 10
/** How much worse the runner-up has to be for the best answer to such a chance to be great. */
const GREAT_GAP = 3
/** Winning chance the opponent loses with anything but the best reply, for a threat to be tricky. */
const HARD_REPLY_GAP = 10

type GradeInput = {
  move: Move
  previous: Move | null
  before: EvaluatedPosition
  after: EvaluatedPosition
  winBefore: number
  winAfter: number
  winLoss: number
  /** Winning chance the opponent gave away with the move before this one. */
  opponentLoss: number
  /** The mover's winning-chance curve, which depends on their rating. */
  steepness: number
  /** The move reached a position from opening theory, by whatever move order. */
  inBook: boolean
}

function classifyMove(input: GradeInput): Classification {
  const { move, previous, before, after, winBefore, winAfter, winLoss, opponentLoss, steepness } = input
  if (input.inBook && winLoss < BOOK_MAX_LOSS) return 'book'
  if (before.legalMoves === 1) return 'forced'

  const isBest = uciOf(move) === before.bestMoveUci
  const base = isBest ? 'best' : gradeByLoss(winLoss)
  if (after.terminal === 'checkmate') return base

  const isRecapture = Boolean(move.captured && previous?.captured && previous.to === move.to)
  const runnerUpWin = before.runnerUp ? moverWinPercent(before.runnerUp.eval, move.color, steepness) : null
  const winWithoutIt = isBest ? runnerUpWin : winBefore

  if (isBest || winLoss < 2) {
    if (
      !isRecapture &&
      winAfter >= 45 &&
      winWithoutIt !== null &&
      winWithoutIt < COMPLETELY_WINNING &&
      findSacrifice(move)
    ) {
      return 'brilliant'
    }
    if (
      isBest &&
      !isRecapture &&
      runnerUpWin !== null &&
      opponentLoss >= CHANCE &&
      winBefore - runnerUpWin >= GREAT_GAP
    ) {
      return 'great'
    }
    return base
  }

  if (winLoss >= 10) {
    // An opponent's error to punish, a mate to play or a tactic that wins material.
    const hadChance =
      opponentLoss >= CHANCE ||
      (before.eval.mate !== null && winBefore === 100) ||
      (!(previous?.captured && previous.to === before.bestMoveUci?.slice(2, 4)) && winsMaterial(before.fen, before.bestLine))
    if (hadChance && winBefore >= WINNING && winAfter > LOSING) return 'miss'
    // Chess.com calls a big drop a blunder only when it costs material or allows mate. Throwing a win all the
    // way to a loss stays one too, since the engine's line can be too short to show what it costs.
    const reversed = winBefore >= WINNING && winAfter <= LOSING
    if (base === 'blunder' && !reversed && !isConcreteLoss(input)) return 'mistake'
    return base
  }

  if (!isRecapture && winAfter > LOSING && winBefore < COMPLETELY_WINNING && isHardToAnswer(after, move.color, steepness)) {
    const threat = findThreat(move)
    const best = threat && playUci(before.fen, before.bestMoveUci)
    if (best && findThreat(best) !== threat) return 'tricky'
  }
  return base
}

function isConcreteLoss({ move, previous, before, after }: GradeInput): boolean {
  // A line too short to follow can't show that nothing was lost.
  if (after.terminal === 'draw' || after.bestLine.length < 2) return true
  const mateAgainst = (ev: EvalView) => ev.mate !== null && ev.mate > 0 !== (move.color === 'w')
  if (mateAgainst(after.eval) && !mateAgainst(before.eval)) return true
  // A piece given up for a few pawns is still lost, even if the line wins some of it back.
  return findSacrifice(move) !== null || losesMaterial(move, previous, after.bestLine)
}

/** True when one reply is clearly better than every other, so the opponent has to find it. */
function isHardToAnswer(after: EvaluatedPosition, mover: 'w' | 'b', steepness: number): boolean {
  if (!after.runnerUp) return false
  return moverWinPercent(after.runnerUp.eval, mover, steepness) - moverWinPercent(after.eval, mover, steepness) >= HARD_REPLY_GAP
}

export const uciOf = (move: Move) => `${move.from}${move.to}${move.promotion ?? ''}`

type ReviewMoveInput = Pick<GradeInput, 'move' | 'previous' | 'before' | 'after' | 'opponentLoss' | 'inBook'> & {
  /** 1-based ply index of the move. */
  ply: number
  opening: Opening | null
  /** The mover's rating, when known: the same slip costs a stronger player more. */
  rating: number | null
}

/** Grades one move from the evaluations on either side of it. */
export function reviewMove({ ply, opening, rating, ...input }: ReviewMoveInput): MoveReview {
  const { move, before, after } = input
  const color = move.color
  const uci = uciOf(move)
  const isBest = uci === before.bestMoveUci

  const steepness = curveForRating(rating)
  const winBefore = moverWinPercent(before.eval, color, steepness)
  const winAfter = moverWinPercent(after.eval, color, steepness)
  // The engine's own choice gives nothing away; a lower score afterwards is search noise.
  const winLoss = isBest ? 0 : Math.max(0, winBefore - winAfter)
  const cpLoss = isBest
    ? 0
    : Math.max(0, moverCentipawns(before.eval, color) - moverCentipawns(after.eval, color))

  return {
    ply,
    moveNumber: Math.ceil(ply / 2),
    color,
    san: move.san,
    uci,
    from: move.from,
    to: move.to,
    classification: classifyMove({ ...input, steepness, winBefore, winAfter, winLoss }),
    winLoss,
    cpLoss,
    bestMoveSan: isBest ? null : before.bestMoveSan,
    bestMoveUci: before.bestMoveUci,
    opening,
  }
}

export async function evaluatePosition(
  fen: string,
  engine: StockfishEngine,
  preset: AnalysisPreset,
): Promise<EvaluatedPosition> {
  const sideToMove: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w'
  const board = new Chess(fen)
  const noMoves = { bestMoveUci: null, bestMoveSan: null, bestLine: [], runnerUp: null, reachedDepth: null }
  const legalMoves = board.moves().length

  if (board.isCheckmate()) {
    return {
      fen,
      sideToMove,
      eval: { cp: null, mate: sideToMove === 'w' ? -1 : 1 },
      ...noMoves,
      legalMoves,
      terminal: 'checkmate',
    }
  }

  if (board.isStalemate() || board.isInsufficientMaterial() || board.isDraw()) {
    return {
      fen,
      sideToMove,
      eval: { cp: 0, mate: null },
      ...noMoves,
      legalMoves,
      terminal: 'draw',
    }
  }

  const result = await engine.evaluate(fen, { depth: preset.depth, movetime: preset.movetime })
  const bestLine = playLine(fen, result.lines?.[0]?.pv ?? []).map(uciOf)
  const second = result.lines?.[1]

  return {
    fen,
    sideToMove,
    eval: toWhiteView(result, sideToMove),
    bestMoveUci: result.bestMove,
    bestMoveSan: playUci(fen, result.bestMove)?.san ?? null,
    // The last reported line can trail the final choice when the search is cut short.
    bestLine: bestLine[0] === result.bestMove ? bestLine : result.bestMove ? [result.bestMove] : [],
    runnerUp:
      second?.pv[0] && second.pv[0] !== result.bestMove
        ? { uci: second.pv[0], eval: toWhiteView(second, sideToMove) }
        : null,
    legalMoves,
    terminal: null,
    reachedDepth: result.depth,
  }
}

function emptyCounts(): Record<Classification, number> {
  return Object.fromEntries(CLASSIFICATION_ORDER.map((key) => [key, 0])) as Record<Classification, number>
}

// Typical accuracy at each level, for players whose own rating isn't known.
const RATING_BY_ACCURACY: Array<[accuracy: number, rating: number]> = [
  [30, 100],
  [50, 250],
  [60, 500],
  [70, 900],
  [75, 1150],
  [80, 1500],
  [85, 2000],
  [90, 2500],
  [95, 3000],
  [100, 3300],
]
const MIN_MOVES_FOR_RATING = 10
const MIN_RATING = 100
const MAX_RATING = 3600

function ratingFromAccuracy(accuracy: number): number {
  const upper = RATING_BY_ACCURACY.findIndex(([value]) => value >= accuracy)
  if (upper <= 0) return RATING_BY_ACCURACY[0][1]
  const [fromAccuracy, fromRating] = RATING_BY_ACCURACY[upper - 1]
  const [toAccuracy, toRating] = RATING_BY_ACCURACY[upper]
  return fromRating + ((accuracy - fromAccuracy) / (toAccuracy - fromAccuracy)) * (toRating - fromRating)
}

/**
 * Chess.com's game rating starts from the player's own rating and moves with how
 * the game compares to what is usual at that level. Its formula is private. The
 * constants here follow the few game ratings seen next to an accuracy: four from
 * players near 1900, two near 800 and one very poor game, so treat it as rough.
 */
export function estimateRating(accuracy: number | null, moves: number, ownRating: number | null): number | null {
  if (accuracy === null || moves < MIN_MOVES_FOR_RATING) return null
  let rating: number
  if (ownRating === null) {
    rating = ratingFromAccuracy(accuracy)
  } else {
    const usual = usualAccuracy(ownRating)
    const difference = accuracy - usual
    // Each point counts for less once a game is far below the usual level.
    rating = ownRating + 41 * Math.max(-7, difference) + 15 * Math.min(0, difference + 7)
  }
  return Math.round(clamp(rating, MIN_RATING, MAX_RATING) / 50) * 50
}

const OPENING_MAX_PLIES = 24

/** The phase each move was played in; a game never goes back to an earlier phase. */
export function phasesOf(fens: string[]): GamePhase[] {
  let phase: GamePhase = 'opening'
  return fens.slice(0, -1).map((fen, index) => {
    const pieces = countPieces(fen)
    if (pieces <= 6) phase = 'endgame'
    else if (phase === 'opening' && (pieces <= 10 || index >= OPENING_MAX_PLIES)) phase = 'middlegame'
    return phase
  })
}

export type AnalyzeOptions = {
  presetKey: AnalysisPresetKey
  /** Without a book, opening moves are graded like any other move. */
  book?: OpeningBook
  onProgress?: (progress: AnalysisProgress) => void
  shouldAbort?: () => boolean
  /** Awaited between positions, so a pause holds the run with its finished results intact. */
  waitWhilePaused?: () => Promise<void>
}

export async function analyzeGame(
  model: GameModel,
  engines: StockfishEngine[],
  options: AnalyzeOptions,
): Promise<GameAnalysis> {
  const preset = ANALYSIS_PRESETS[options.presetKey]
  const total = model.fens.length
  const positions: EvaluatedPosition[] = new Array(total)
  const cache = new Map<string, Promise<EvaluatedPosition>>()
  let done = 0

  // Each engine takes one unbroken stretch of the game: neighbouring positions
  // share most of their search, which its hash table then speeds up.
  const evaluateStretch = async (engine: StockfishEngine, start: number, end: number) => {
    for (let index = start; index < end; index += 1) {
      await options.waitWhilePaused?.()
      if (options.shouldAbort?.()) throw new Error('Analysis aborted')

      const fen = model.fens[index]
      const evaluated = cache.get(fen) ?? evaluatePosition(fen, engine, preset)
      cache.set(fen, evaluated)
      positions[index] = await evaluated
      done += 1
      options.onProgress?.({ done, total })
    }
  }
  const boundary = (part: number) => Math.round((total * part) / engines.length)
  await Promise.all(engines.map((engine, part) => evaluateStretch(engine, boundary(part), boundary(part + 1))))

  // A pause during the last search should hold the finished review back too.
  await options.waitWhilePaused?.()
  if (options.shouldAbort?.()) throw new Error('Analysis aborted')

  let opening: Opening | null = null
  let opponentLoss = 0

  const moves: MoveReview[] = model.moves.map((move, index) => {
    const after = positions[index + 1]
    const inBook = Boolean(options.book?.has(after.fen))
    const named = inBook ? (options.book?.nameOf(after.fen) ?? null) : null
    if (named) opening = named

    const review = reviewMove({
      ply: index + 1,
      move,
      previous: model.moves[index - 1] ?? null,
      before: positions[index],
      after,
      opponentLoss,
      inBook,
      opening: named,
      rating: model[move.color === 'w' ? 'white' : 'black'].rating,
    })
    opponentLoss = review.winLoss
    return review
  })

  const phases = phasesOf(model.fens)

  const report = (color: 'w' | 'b', ownRating: number | null): PlayerReport => {
    const own = moves.filter((move) => move.color === color)
    const counts = emptyCounts()
    for (const move of own) counts[countedAs(move.classification)] += 1
    const accuracy = gameAccuracy(own, positions)
    return {
      accuracy,
      counts,
      moves: own.length,
      blunders: counts.blunder,
      estimatedRating: estimateRating(accuracy, own.length, ownRating),
      skills: gradeSkills({ moves: own, model, positions, phases, rating: ownRating }),
    }
  }

  return {
    presetKey: options.presetKey,
    positions,
    moves,
    opening,
    white: report('w', model.white.rating),
    black: report('b', model.black.rating),
  }
}

/** Swaps our accuracy estimate for Chess.com's own number, and bases the game rating on it. */
export function withPublishedAccuracy(
  analysis: GameAnalysis,
  players: Record<'white' | 'black', { rating: number | null }>,
  published: { white: number; black: number } | undefined,
): GameAnalysis {
  if (!published) return analysis
  const report = (side: 'white' | 'black'): PlayerReport => ({
    ...analysis[side],
    accuracy: Math.round(published[side] * 10) / 10,
    estimatedRating: estimateRating(published[side], analysis[side].moves, players[side].rating),
  })
  return { ...analysis, white: report('white'), black: report('black'), accuracySource: 'chess.com' }
}

export function formatEval(ev: EvalView): string {
  if (ev.mate !== null) {
    const distance = Math.abs(ev.mate)
    return ev.mate > 0 ? `M${distance}` : `−M${distance}`
  }
  const cp = ev.cp ?? 0
  const pawns = Math.abs(cp) / 100
  const text = pawns >= 10 ? pawns.toFixed(0) : pawns.toFixed(1)
  if (text === '0.0') return text
  return cp > 0 ? `+${text}` : `−${text}`
}

export function formatMoveLabel(move: Pick<MoveReview, 'moveNumber' | 'color' | 'san'>): string {
  return move.color === 'w' ? `${move.moveNumber}. ${move.san}` : `${move.moveNumber}… ${move.san}`
}
