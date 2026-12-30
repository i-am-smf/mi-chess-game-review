'use client'

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FlipHorizontal2,
  Pause,
  Play,
} from 'lucide-react'
import { Chessboard } from 'react-chessboard'

import type { GameModel } from '@/lib/game-model'
import {
  formatEval,
  formatMoveLabel,
  winPercentForWhite,
  type AnalysisPresetKey,
  type GameAnalysis,
  type MoveReview,
  type PlayerReport,
} from '@/lib/review'
import { cn } from '@/lib/utils'

import { CLASSIFICATION_STYLES } from './classification'
import { EvalBar } from './eval-bar'
import { EvalGraph } from './eval-graph'
import { MoveList } from './move-list'
import { SummaryPanel } from './summary-panel'

type AnalysisViewProps = {
  model: GameModel
  analysis: GameAnalysis
  onPresetChange: (key: AnalysisPresetKey) => void
}

type Color = 'white' | 'black'

function firstInterestingPly(moves: MoveReview[]): number {
  const blunder = moves.find((move) => move.classification === 'blunder')
  if (blunder) return blunder.ply
  const mistake = moves.find((move) => move.classification === 'mistake')
  return mistake ? mistake.ply : 0
}

function annotationFor(move: MoveReview): string {
  if (move.classification === 'best') return 'Top engine choice — nothing better was on the board.'
  if (move.classification === 'excellent') return 'Practically as good as the engine’s pick.'
  if (move.classification === 'good') return 'A solid move; the evaluation barely moved.'
  const better = move.bestMoveSan ? ` Engine preferred ${move.bestMoveSan}.` : ''
  if (move.classification === 'inaccuracy') return `This let some of the advantage slip.${better}`
  if (move.classification === 'mistake') return `A costly slip — the evaluation swung.${better}`
  return `A blunder — this changes the game.${better}`
}

function BoardButton({
  label,
  onClick,
  disabled = false,
  active = false,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35',
        active
          ? 'border-brass/40 bg-brass/15 text-brass hover:bg-brass/25'
          : 'border-border bg-surface text-foreground/85 hover:bg-surface-2 hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

function PlayerStrip({
  color,
  name,
  rating,
  report,
}: {
  color: Color
  name: string
  rating: number | null
  report: PlayerReport
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            'size-3 shrink-0 rounded-[3px] border border-border',
            color === 'white' ? 'bg-foreground' : 'bg-surface-2',
          )}
          aria-hidden="true"
        />
        <p className="truncate font-medium">{name}</p>
        {rating !== null ? (
          <span className="text-sm text-muted-foreground tabular-nums">{rating}</span>
        ) : null}
      </div>
      {report.accuracy !== null ? (
        <span className="shrink-0 rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium tabular-nums">
          {report.accuracy.toFixed(1)}% <span className="text-muted-foreground">accuracy</span>
        </span>
      ) : null}
    </div>
  )
}

export function AnalysisView({ model, analysis, onPresetChange }: AnalysisViewProps) {
  const totalPlies = model.moves.length
  const [currentPly, setCurrentPly] = useState(() => firstInterestingPly(analysis.moves))
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setPlaying(false)
        setCurrentPly((ply) => Math.max(0, ply - 1))
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setPlaying(false)
        setCurrentPly((ply) => Math.min(totalPlies, ply + 1))
      } else if (event.key === 'Home') {
        event.preventDefault()
        setPlaying(false)
        setCurrentPly(0)
      } else if (event.key === 'End') {
        event.preventDefault()
        setPlaying(false)
        setCurrentPly(totalPlies)
      } else if (event.key === ' ') {
        event.preventDefault()
        setPlaying((value) => {
          if (!value && currentPly >= totalPlies) setCurrentPly(0)
          return !value
        })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [totalPlies, currentPly])

  useEffect(() => {
    if (!playing) return
    if (currentPly >= totalPlies) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => {
      setCurrentPly((ply) => Math.min(totalPlies, ply + 1))
    }, 700)
    return () => window.clearTimeout(timer)
  }, [playing, currentPly, totalPlies])

  const safePly = Math.min(currentPly, totalPlies)
  const fen = model.fens[safePly]
  const position = analysis.positions[safePly]
  const currentMove = safePly > 0 ? analysis.moves[safePly - 1] : null
  const positionBeforeMove = safePly > 0 ? analysis.positions[safePly - 1] : null

  const topColor: Color = orientation === 'white' ? 'black' : 'white'
  const bottomColor: Color = orientation === 'white' ? 'white' : 'black'
  const playerInfo = (color: Color) =>
    color === 'white'
      ? { name: model.white.name, rating: model.white.rating, report: analysis.white }
      : { name: model.black.name, rating: model.black.rating, report: analysis.black }

  const squareStyles: Record<string, CSSProperties> = {}
  if (currentMove) {
    const highlight = 'color-mix(in srgb, var(--brass) 42%, transparent)'
    squareStyles[currentMove.from] = { backgroundColor: highlight }
    squareStyles[currentMove.to] = { backgroundColor: highlight }
  }

  const showBestArrow =
    currentMove &&
    positionBeforeMove?.bestMoveUci &&
    positionBeforeMove.bestMoveUci !== currentMove.uci &&
    (currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'blunder')

  const arrows = showBestArrow
    ? [
        {
          startSquare: positionBeforeMove.bestMoveUci!.slice(0, 2),
          endSquare: positionBeforeMove.bestMoveUci!.slice(2, 4),
          color: 'var(--best)',
        },
      ]
    : []

  const boardOptions = {
    id: 'review-board',
    position: fen,
    boardOrientation: orientation,
    allowDragging: false,
    allowDrawingArrows: false,
    showNotation: true,
    animationDurationInMs: 180,
    darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
    lightSquareStyle: { backgroundColor: 'var(--board-light)' },
    squareStyles,
    arrows,
  }

  const topPlayer = playerInfo(topColor)
  const bottomPlayer = playerInfo(bottomColor)
  const moveStyle = currentMove ? CLASSIFICATION_STYLES[currentMove.classification] : null
  const whiteShare = Math.round(winPercentForWhite(position.eval))

  const stopAndSelect = (ply: number) => {
    setPlaying(false)
    setCurrentPly(ply)
  }

  const togglePlay = () => {
    setPlaying((value) => {
      if (!value && safePly >= totalPlies) setCurrentPly(0)
      return !value
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <SummaryPanel model={model} analysis={analysis} onPresetChange={onPresetChange} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,430px)] lg:items-start">
        <section aria-label="Game board and playback" className="mx-auto w-full max-w-[620px] lg:mx-0">
          <div className="flex gap-3">
            <EvalBar ev={position.eval} orientation={orientation} className="my-11" />

            <div className="min-w-0 flex-1">
            <PlayerStrip
              color={topColor}
              name={topPlayer.name}
              rating={topPlayer.rating}
              report={topPlayer.report}
            />

            <div className="overflow-hidden rounded-lg border border-border shadow-2xl shadow-black/40">
              <Chessboard options={boardOptions} />
            </div>

            <PlayerStrip
              color={bottomColor}
              name={bottomPlayer.name}
              rating={bottomPlayer.rating}
              report={bottomPlayer.report}
            />

            <p className="sr-only" aria-live="polite">
              {currentMove && moveStyle
                ? `${formatMoveLabel(currentMove)}: ${moveStyle.label}. Position after move ${safePly} of ${totalPlies}. Evaluation ${formatEval(position.eval)} for White.`
                : 'Starting position.'}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <BoardButton
                label="Start of game"
                onClick={() => stopAndSelect(0)}
                disabled={safePly === 0}
              >
                <ChevronsLeft className="size-4" aria-hidden="true" />
              </BoardButton>
              <BoardButton
                label="Previous move"
                onClick={() => stopAndSelect(Math.max(0, safePly - 1))}
                disabled={safePly === 0}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </BoardButton>
              <BoardButton
                label={playing ? 'Pause replay' : 'Play replay'}
                onClick={togglePlay}
                active={playing}
              >
                {playing ? (
                  <Pause className="size-4" aria-hidden="true" />
                ) : (
                  <Play className="size-4" aria-hidden="true" />
                )}
              </BoardButton>
              <BoardButton
                label="Next move"
                onClick={() => stopAndSelect(Math.min(totalPlies, safePly + 1))}
                disabled={safePly === totalPlies}
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </BoardButton>
              <BoardButton
                label="End of game"
                onClick={() => stopAndSelect(totalPlies)}
                disabled={safePly === totalPlies}
              >
                <ChevronsRight className="size-4" aria-hidden="true" />
              </BoardButton>

              <div className="ml-auto flex items-center gap-2">
                <span className="text-sm text-muted-foreground tabular-nums">
                  {safePly} / {totalPlies}
                </span>
                <BoardButton
                  label="Flip board"
                  onClick={() =>
                    setOrientation((value) => (value === 'white' ? 'black' : 'white'))
                  }
                >
                  <FlipHorizontal2 className="size-4" aria-hidden="true" />
                </BoardButton>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-surface p-4">
              {currentMove && moveStyle ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold tracking-wide uppercase',
                        moveStyle.chip,
                      )}
                    >
                      <span aria-hidden="true">{moveStyle.mark}</span>
                      {moveStyle.label}
                    </span>
                    <p className="font-display text-lg font-semibold">
                      {formatMoveLabel(currentMove)}
                    </p>
                    <p className="ml-auto text-sm text-muted-foreground tabular-nums">
                      {formatEval(analysis.positions[safePly - 1].eval)}
                      <span className="mx-1.5" aria-hidden="true">
                        →
                      </span>
                      {formatEval(position.eval)}
                    </p>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {annotationFor(currentMove)}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/70 pt-2.5 text-xs text-muted-foreground">
                    <span>
                      Move accuracy{' '}
                      <span className="font-semibold text-foreground/90 tabular-nums">
                        {Math.round(currentMove.accuracy)}%
                      </span>
                    </span>
                    <span>
                      White winning chances{' '}
                      <span className="font-semibold text-foreground/90 tabular-nums">
                        {whiteShare}%
                      </span>
                    </span>
                    {showBestArrow ? (
                      <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-best" aria-hidden="true" />
                        Arrow: engine’s choice
                      </span>
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <p className="font-display text-base font-semibold">Starting position</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Step through with the arrow keys, press play, or pick a move from the list.
                    Whenever a move gave something away, a green arrow shows what Stockfish would
                    have played instead.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
        </section>

        <div className="flex min-w-0 flex-col gap-6">
          <EvalGraph
            positions={analysis.positions}
            moves={analysis.moves}
            currentPly={safePly}
            onSelectPly={stopAndSelect}
          />
          <MoveList
            moves={analysis.moves}
            positions={analysis.positions}
            currentPly={safePly}
            onSelectPly={stopAndSelect}
          />
        </div>
      </div>
    </div>
  )
}
