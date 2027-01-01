'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FlipHorizontal2,
  Pause,
  Play,
} from 'lucide-react'

import { BOARD_THEMES, readBoardTheme, storeBoardTheme } from '@/lib/board-themes'
import { timeLeft } from '@/lib/clock'
import { coachNote, type CoachNote } from '@/lib/coach'
import type { GameModel } from '@/lib/game-model'
import {
  formatEval,
  formatMoveLabel,
  KEY_CLASSIFICATIONS,
  countedAs,
  type AnalysisPresetKey,
  type Classification,
  type GameAnalysis,
} from '@/lib/review'
import { playLine, playUci } from '@/lib/tactics'
import { extendLine, type TriedLine } from '@/lib/tried-line'
import { cn } from '@/lib/utils'

import { CoachCard } from './coach-card'
import { EvalBar } from './eval-bar'
import { EvalGraph } from './eval-graph'
import { MoveList } from './move-list'
import { PlayerStrip } from './player-strip'
import { ReportPanel } from './report-panel'
import { ReviewBoard, type PromotionPiece } from './review-board'
import { TriedMoves } from './tried-moves'
import { useTriedLine } from './use-tried-line'

type AnalysisViewProps = {
  model: GameModel
  analysis: GameAnalysis
  onPresetChange: (key: AnalysisPresetKey) => void
}

/** What the board shows: the game, the engine's better line, a second try at a move, or the reader's own moves. */
type Mode =
  | { kind: 'game' }
  | { kind: 'line'; step: number }
  | { kind: 'retry'; outcome: 'waiting' | 'wrong' | 'solved'; hint: boolean; solvedWith: string | null }
  | { kind: 'explore'; line: TriedLine }

type Tab = 'report' | 'moves'

const GAME: Mode = { kind: 'game' }
const LINE_LENGTH = 8
const RETRY_GRADES: ReadonlySet<Classification> = new Set(['tricky', 'inaccuracy', 'mistake', 'miss', 'blunder'])

const ACTION =
  'inline-flex min-h-10 items-center rounded-lg border border-border bg-surface px-3 text-sm font-medium transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40'
const PRIMARY_ACTION = cn(ACTION, 'border-transparent bg-brass font-semibold text-primary-foreground hover:bg-brass/90')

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
        'inline-flex h-11 min-w-10 flex-1 items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:max-w-16',
        active
          ? 'border-brass/40 bg-brass/15 text-brass hover:bg-brass/25'
          : 'border-border bg-surface text-foreground/85 hover:bg-surface-2 hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

export function AnalysisView({ model, analysis, onPresetChange }: AnalysisViewProps) {
  const totalPlies = model.moves.length
  const boardRef = useRef<HTMLElement | null>(null)
  const [currentPly, setCurrentPly] = useState(0)
  const [mode, setMode] = useState<Mode>(GAME)
  const [tab, setTab] = useState<Tab>('report')
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [playing, setPlaying] = useState(false)
  // This only renders once a game has loaded in the browser, so storage is available.
  const [theme, setTheme] = useState(readBoardTheme)

  const [promoting, setPromoting] = useState<{ fen: string; from: string; to: string } | null>(null)
  const triedLine = mode.kind === 'explore' ? mode.line : null
  const tried = useTriedLine(triedLine, model, analysis)

  const goTo = useCallback(
    (ply: number) => {
      setPlaying(false)
      setMode(GAME)
      setCurrentPly(Math.min(totalPlies, Math.max(0, ply)))
    },
    [totalPlies],
  )

  /** Moves through the line being tried, or through the game when there is none. */
  const stepBy = useCallback(
    (delta: 1 | -1) => {
      if (!triedLine) return goTo(currentPly + delta)
      const step = Math.min(triedLine.moves.length, Math.max(0, triedLine.step + delta))
      setMode({ kind: 'explore', line: { ...triedLine, step } })
    },
    [triedLine, currentPly, goTo],
  )

  const togglePlay = useCallback(() => {
    setMode(GAME)
    if (!playing && currentPly >= totalPlies) setCurrentPly(0)
    setPlaying(!playing)
  }, [playing, currentPly, totalPlies])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      // The board handles its own keys while a piece is being moved with the keyboard.
      if (event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === 'ArrowLeft') stepBy(-1)
      else if (event.key === 'ArrowRight') stepBy(1)
      else if (event.key === 'Escape' && promoting) setPromoting(null)
      else if (event.key === 'Escape' && triedLine) setMode(GAME)
      else if (event.key === 'Home') goTo(0)
      else if (event.key === 'End') goTo(totalPlies)
      // On a focused button, space already presses that button.
      else if (event.key === ' ' && !target?.closest('button, a')) togglePlay()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [totalPlies, goTo, stepBy, togglePlay, promoting, triedLine])

  useEffect(() => {
    if (!playing) return
    if (currentPly >= totalPlies) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setCurrentPly((ply) => Math.min(totalPlies, ply + 1)), 1100)
    return () => window.clearTimeout(timer)
  }, [playing, currentPly, totalPlies])

  const review = currentPly > 0 ? analysis.moves[currentPly - 1] : null
  const before = currentPly > 0 ? analysis.positions[currentPly - 1] : null
  const position = analysis.positions[currentPly]
  const canImprove = Boolean(review && RETRY_GRADES.has(review.classification) && before?.bestMoveUci)
  const line = mode.kind === 'line' && before ? playLine(before.fen, before.bestLine.slice(0, LINE_LENGTH)) : []
  const nextKey = analysis.moves.find((move) => move.ply > currentPly && KEY_CLASSIFICATIONS.has(move.classification))

  const startReview = () => {
    setTab('moves')
    goTo(1)
    boardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const findMove = (color: 'w' | 'b', classification: Classification) => {
    const matches = analysis.moves.filter((move) => move.color === color && countedAs(move.classification) === classification)
    const next = matches.find((move) => move.ply > currentPly) ?? matches[0]
    if (next) goTo(next.ply)
  }

  const tryMove = (from: string, to: string): boolean => {
    if (mode.kind !== 'retry' || mode.outcome === 'solved' || !before) return false
    const runnerUp = before.runnerUp
    // The runner-up is a fair answer too when it is practically as strong.
    const accepted = [before.bestMoveUci]
    if (runnerUp && before.eval.cp !== null && runnerUp.eval.cp !== null && Math.abs(before.eval.cp - runnerUp.eval.cp) <= 20) {
      accepted.push(runnerUp.uci)
    }
    const solved = accepted.find((uci) => uci?.slice(0, 4) === `${from}${to}`)
    if (solved) {
      setMode({ kind: 'retry', outcome: 'solved', hint: false, solvedWith: solved })
      return true
    }
    // Dropping a piece back on its square, or somewhere it can't go, isn't an attempt.
    if (playUci(before.fen, `${from}${to}q`) || playUci(before.fen, `${from}${to}`)) {
      setMode({ ...mode, outcome: 'wrong' })
    }
    return false
  }

  /** Plays the reader's own move from whatever the board shows. */
  const playOwnMove = (from: string, to: string, promotion?: PromotionPiece): boolean => {
    if (!promotion && playUci(fen, `${from}${to}q`)?.promotion) {
      setPlaying(false)
      setPromoting({ fen, from, to })
      return false
    }
    const move = playUci(fen, `${from}${to}${promotion ?? ''}`)
    if (!move) return false
    if (mode.kind === 'game' && model.moves[currentPly]?.lan === move.lan) {
      // That is what happened in the game, so carry on with the review.
      goTo(currentPly + 1)
      return true
    }
    let start: TriedLine
    if (mode.kind === 'explore') start = mode.line
    else if (mode.kind === 'game') start = { rootPly: currentPly, moves: [], step: 0 }
    else {
      const solved = mode.kind === 'retry' && before ? playUci(before.fen, mode.solvedWith) : null
      const moves = mode.kind === 'line' ? line.slice(0, mode.step) : solved ? [solved] : []
      start = { rootPly: currentPly - 1, moves, step: moves.length }
    }
    setPlaying(false)
    setMode({ kind: 'explore', line: extendLine(start, move) })
    return true
  }

  let fen = model.fens[currentPly]
  let lastMove: { from: string; to: string; classification?: Classification } | null = review
  let arrow: { from: string; to: string } | null = null
  let note: CoachNote
  let badge: Classification | null = review?.classification ?? null
  let evaluation: string | undefined = formatEval(position.eval)

  let barEval = mode.kind === 'game' ? position.eval : (before ?? position).eval
  let bestReply: string | null = null

  if (triedLine) {
    const { rootPly, moves, step } = triedLine
    const move = step > 0 ? moves[step - 1] : null
    const from = move ? move.before : model.fens[rootPly]
    fen = move ? move.after : from
    const shownBefore = tried.positionOf(from)
    const shown = tried.positionOf(fen)
    const triedReview = move ? (tried.reviews[step - 1] ?? null) : null
    lastMove = move ? { from: move.from, to: move.to, classification: triedReview?.classification } : null
    badge = triedReview?.classification ?? null
    evaluation = shown && formatEval(shown.eval)
    barEval = (shown ?? shownBefore ?? analysis.positions[rootPly]).eval
    bestReply = shown?.bestMoveUci ?? null
    if (!move) {
      note = { title: 'Your line starts here', detail: 'Move a piece to try something else, or return to the game.' }
    } else if (triedReview && shownBefore && shown) {
      note = coachNote(triedReview, move, moves[step - 2] ?? model.moves[rootPly - 1] ?? null, shownBefore, shown)
      if (RETRY_GRADES.has(triedReview.classification) && shownBefore.bestMoveUci) {
        arrow = { from: shownBefore.bestMoveUci.slice(0, 2), to: shownBefore.bestMoveUci.slice(2, 4) }
      }
    } else if (tried.failed) {
      note = { title: `You tried ${move.san}`, detail: 'The engine stopped before it could check this move.' }
    } else {
      note = { title: `Checking ${move.san}…`, detail: 'You can keep moving pieces for either side.' }
    }
  } else if (mode.kind === 'line' && before && review) {
    const shown = line[mode.step - 1]
    fen = shown?.after ?? before.fen
    lastMove = shown ? { from: shown.from, to: shown.to, classification: mode.step === 1 ? 'best' : undefined } : null
    badge = 'best'
    note = {
      title: `Better was ${review.bestMoveSan ?? ''}`,
      detail: line.map((move) => move.san).join(' '),
    }
    evaluation = formatEval(before.eval)
  } else if (mode.kind === 'retry' && before && review) {
    const solved = playUci(before.fen, mode.solvedWith)
    fen = solved?.after ?? before.fen
    lastMove = solved ? { from: solved.from, to: solved.to, classification: 'best' } : null
    badge = solved ? 'best' : null
    evaluation = undefined
    note = solved
      ? { title: `Yes, ${solved.san}!`, detail: 'That is the move the engine was looking for.' }
      : mode.outcome === 'wrong'
        ? { title: 'Not that one', detail: 'Try again, or ask for a hint.' }
        : {
            title: `Find a better move than ${review.san}`,
            detail: `${review.color === 'w' ? 'White' : 'Black'} to play. Move a piece on the board.`,
          }
  } else if (review && before) {
    note = coachNote(review, model.moves[currentPly - 1], model.moves[currentPly - 2] ?? null, before, position)
    if (canImprove && before.bestMoveUci) {
      arrow = { from: before.bestMoveUci.slice(0, 2), to: before.bestMoveUci.slice(2, 4) }
    }
  } else {
    const keyMoves = analysis.moves.filter((move) => KEY_CLASSIFICATIONS.has(move.classification)).length
    note = {
      title: 'Your review is ready',
      detail:
        keyMoves > 0
          ? `There ${keyMoves === 1 ? 'is 1 key moment' : `are ${keyMoves} key moments`} in this game. Step through the moves and I’ll explain each one. Move any piece to try your own idea.`
          : 'A steady game with no big swings. Step through the moves and I’ll explain each one. Move any piece to try your own idea.',
    }
    evaluation = undefined
  }

  // Side lines have no clock of their own, so they keep the times from where they left the game.
  const clockPly = triedLine ? triedLine.rootPly : mode.kind === 'game' ? currentPly : currentPly - 1

  const strip = (color: 'white' | 'black') => (
    <PlayerStrip
      color={color}
      name={model[color].name}
      rating={model[color].rating}
      accuracy={analysis[color].accuracy}
      fen={fen}
      timeLeft={timeLeft(model.payload, color, clockPly)}
    />
  )

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] lg:items-start">
      <section
        ref={boardRef}
        aria-label="Game board and playback"
        className="mx-auto w-full max-w-[720px] scroll-mt-2 lg:sticky lg:top-4"
        style={{ width: 'min(100%, max(320px, calc(100dvh - 230px)))' }}
      >
        <div className="flex gap-2 sm:gap-3">
          <EvalBar ev={barEval} orientation={orientation} className="my-12" />
          <div className="min-w-0 flex-1">
            {strip(orientation === 'white' ? 'black' : 'white')}
            <ReviewBoard
              id="review-board"
              fen={fen}
              orientation={orientation}
              theme={theme}
              lastMove={lastMove}
              arrow={arrow}
              hintSquare={mode.kind === 'retry' && mode.hint ? before?.bestMoveUci?.slice(0, 2) : null}
              onMove={mode.kind === 'retry' && mode.outcome !== 'solved' ? tryMove : playOwnMove}
              promotion={
                promoting?.fen === fen
                  ? {
                      onPick: (piece) => {
                        setPromoting(null)
                        playOwnMove(promoting.from, promoting.to, piece)
                      },
                      onCancel: () => setPromoting(null),
                    }
                  : null
              }
            />
            {strip(orientation)}
          </div>
        </div>

        <div className="mt-1 flex items-center gap-1.5 sm:gap-2">
          <BoardButton label="Start of game" onClick={() => goTo(0)} disabled={!triedLine && currentPly === 0}>
            <ChevronsLeft className="size-5" aria-hidden="true" />
          </BoardButton>
          <BoardButton label="Previous move" onClick={() => stepBy(-1)} disabled={triedLine ? triedLine.step === 0 : currentPly === 0}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </BoardButton>
          <BoardButton label={playing ? 'Pause replay' : 'Play replay'} onClick={togglePlay} active={playing}>
            {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
          </BoardButton>
          <BoardButton
            label="Next move"
            onClick={() => stepBy(1)}
            disabled={triedLine ? triedLine.step === triedLine.moves.length : currentPly === totalPlies}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </BoardButton>
          <BoardButton label="End of game" onClick={() => goTo(totalPlies)} disabled={!triedLine && currentPly === totalPlies}>
            <ChevronsRight className="size-5" aria-hidden="true" />
          </BoardButton>
          <BoardButton
            label="Flip board"
            onClick={() => setOrientation((value) => (value === 'white' ? 'black' : 'white'))}
          >
            <FlipHorizontal2 className="size-5" aria-hidden="true" />
          </BoardButton>
          <div role="group" aria-label="Board colors" className="ml-auto hidden items-center gap-1 sm:flex">
            {BOARD_THEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-label={`${option.label} board`}
                aria-pressed={option.id === theme.id}
                title={option.label}
                onClick={() => {
                  setTheme(option)
                  storeBoardTheme(option)
                }}
                className={cn(
                  'size-7 rounded-full border-2 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none',
                  option.id === theme.id ? 'border-brass' : 'border-border',
                )}
                style={{ background: `linear-gradient(135deg, ${option.light} 50%, ${option.dark} 50%)` }}
              />
            ))}
          </div>
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-4">
        <CoachCard classification={badge} note={note} evaluation={evaluation}>
          {mode.kind === 'explore' ? (
            <>
              <TriedMoves
                line={mode.line}
                reviews={tried.reviews}
                onSelect={(step) => setMode({ kind: 'explore', line: { ...mode.line, step } })}
              />
              <button type="button" className={PRIMARY_ACTION} onClick={() => setMode(GAME)}>
                Return to game
              </button>
              {tried.failed ? (
                <button type="button" className={ACTION} onClick={tried.retry}>
                  Check again
                </button>
              ) : (
                <button
                  type="button"
                  className={ACTION}
                  disabled={!bestReply}
                  onClick={() => {
                    const reply = playUci(fen, bestReply)
                    if (reply) setMode({ kind: 'explore', line: extendLine(mode.line, reply) })
                  }}
                >
                  {mode.line.step > 0 ? 'Play best reply' : 'Play best move'}
                </button>
              )}
              <button
                type="button"
                className={ACTION}
                disabled={mode.line.step === 0}
                onClick={() => stepBy(-1)}
              >
                Take back
              </button>
            </>
          ) : mode.kind === 'game' ? (
            <>
              {currentPly === 0 ? (
                <button type="button" className={PRIMARY_ACTION} onClick={startReview}>
                  Start review
                </button>
              ) : (
                <button
                  type="button"
                  className={PRIMARY_ACTION}
                  onClick={() => goTo(currentPly + 1)}
                  disabled={currentPly === totalPlies}
                >
                  Next
                </button>
              )}
              {canImprove ? (
                <>
                  <button type="button" className={ACTION} onClick={() => { setPlaying(false); setMode({ kind: 'line', step: 1 }) }}>
                    Show best line
                  </button>
                  <button
                    type="button"
                    className={ACTION}
                    onClick={() => {
                      setPlaying(false)
                      setMode({ kind: 'retry', outcome: 'waiting', hint: false, solvedWith: null })
                    }}
                  >
                    Retry
                  </button>
                </>
              ) : null}
              {nextKey ? (
                <button
                  type="button"
                  className={ACTION}
                  onClick={() => {
                    setTab('moves')
                    goTo(nextKey.ply)
                  }}
                  title={formatMoveLabel(nextKey)}
                >
                  Next key moment
                </button>
              ) : null}
            </>
          ) : mode.kind === 'line' ? (
            <>
              <button
                type="button"
                className={ACTION}
                disabled={mode.step <= 1}
                onClick={() => setMode({ kind: 'line', step: mode.step - 1 })}
              >
                Back
              </button>
              <button
                type="button"
                className={PRIMARY_ACTION}
                disabled={mode.step >= line.length}
                onClick={() => setMode({ kind: 'line', step: mode.step + 1 })}
              >
                Next in line
              </button>
              <button type="button" className={ACTION} onClick={() => setMode(GAME)}>
                Return to game
              </button>
            </>
          ) : (
            <>
              {mode.outcome !== 'solved' ? (
                <button type="button" className={ACTION} disabled={mode.hint} onClick={() => setMode({ ...mode, hint: true })}>
                  Hint
                </button>
              ) : null}
              <button
                type="button"
                className={mode.outcome === 'solved' ? PRIMARY_ACTION : ACTION}
                onClick={() => (mode.outcome === 'solved' ? goTo(currentPly + 1) : setMode(GAME))}
              >
                {mode.outcome === 'solved' ? 'Continue' : 'Return to game'}
              </button>
            </>
          )}
        </CoachCard>

        <EvalGraph
          positions={analysis.positions}
          moves={analysis.moves}
          currentPly={currentPly}
          onSelectPly={goTo}
        />

        <div className="rounded-xl border border-border bg-surface">
          <div role="tablist" aria-label="Review details" className="grid grid-cols-2 border-b border-border/70 p-1">
            {(['report', 'moves'] as const).map((key) => (
              <button
                key={key}
                id={`tab-${key}`}
                type="button"
                role="tab"
                aria-selected={tab === key}
                aria-controls="review-tabpanel"
                onClick={() => setTab(key)}
                className={cn(
                  'min-h-10 rounded-lg text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none',
                  tab === key ? 'bg-surface-2 text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {key === 'report' ? 'Report' : 'Moves'}
              </button>
            ))}
          </div>
          <div id="review-tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === 'report' ? (
              <ReportPanel model={model} analysis={analysis} onPresetChange={onPresetChange} onFind={findMove} />
            ) : (
              <MoveList
                moves={analysis.moves}
                positions={analysis.positions}
                currentPly={currentPly}
                onSelectPly={goTo}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
