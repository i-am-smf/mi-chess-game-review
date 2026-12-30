'use client'

import { useEffect, useRef } from 'react'

import { formatEval, type EvaluatedPosition, type MoveReview } from '@/lib/review'
import { cn } from '@/lib/utils'

import { CLASSIFICATION_STYLES } from './classification'

type MoveListProps = {
  moves: MoveReview[]
  positions: EvaluatedPosition[]
  currentPly: number
  onSelectPly: (ply: number) => void
}

const ROW_GRID = 'grid-cols-[2.5rem_1fr_1fr_3.25rem]'

export function MoveList({ moves, positions, currentPly, onSelectPly }: MoveListProps) {
  const listRef = useRef<HTMLOListElement | null>(null)

  useEffect(() => {
    const container = listRef.current
    const active = container?.querySelector<HTMLElement>('[data-active="true"]')
    if (!container || !active) return
    // Adjust only the list's own scroll position so the page itself never jumps.
    const containerRect = container.getBoundingClientRect()
    const activeRect = active.getBoundingClientRect()
    if (activeRect.top < containerRect.top) {
      container.scrollTop -= containerRect.top - activeRect.top + 8
    } else if (activeRect.bottom > containerRect.bottom) {
      container.scrollTop += activeRect.bottom - containerRect.bottom + 8
    }
  }, [currentPly])

  const rows: Array<{ number: number; white: MoveReview; black: MoveReview | null }> = []
  for (let index = 0; index < moves.length; index += 2) {
    rows.push({
      number: index / 2 + 1,
      white: moves[index],
      black: moves[index + 1] ?? null,
    })
  }

  return (
    <section aria-labelledby="move-list-heading" className="rounded-xl border border-border bg-surface">
      <header className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
        <h2
          id="move-list-heading"
          className="font-display text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase"
        >
          Moves
        </h2>
        <p className="text-xs text-muted-foreground">Pick a move to jump there</p>
      </header>

      <div
        className={cn(
          'grid items-center gap-x-1 px-3 pt-2.5 pb-1 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground/80 uppercase',
          ROW_GRID,
        )}
        aria-hidden="true"
      >
        <span className="pl-1.5">#</span>
        <span className="pl-2">White</span>
        <span className="pl-2">Black</span>
        <span className="pr-1.5 text-right">Eval</span>
      </div>

      <ol ref={listRef} className="scroll-slim max-h-[22rem] overflow-y-auto px-3 pb-3">
        {rows.map(({ number, white, black }) => {
          const lastMove = black ?? white
          const evalView = positions[lastMove.ply]?.eval
          return (
            <li key={number} className={cn('grid items-center gap-x-1', ROW_GRID)}>
              <span className="pl-1.5 text-sm text-muted-foreground tabular-nums">{number}.</span>
              <MoveCell move={white} active={white.ply === currentPly} onSelect={onSelectPly} />
              {black ? (
                <MoveCell move={black} active={black.ply === currentPly} onSelect={onSelectPly} />
              ) : (
                <span aria-hidden="true" />
              )}
              <span className="pr-1.5 text-right text-xs text-muted-foreground tabular-nums">
                {evalView ? formatEval(evalView) : ''}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function MoveCell({
  move,
  active,
  onSelect,
}: {
  move: MoveReview
  active: boolean
  onSelect: (ply: number) => void
}) {
  const style = CLASSIFICATION_STYLES[move.classification]
  return (
    <button
      type="button"
      data-active={active ? 'true' : undefined}
      aria-current={active ? 'true' : undefined}
      onClick={() => onSelect(move.ply)}
      className={cn(
        'relative flex min-h-11 w-full items-center gap-1.5 rounded-md px-2 py-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none',
        active
          ? 'bg-brass/15 text-foreground ring-1 ring-brass/40 ring-inset'
          : 'text-foreground/85 hover:bg-surface-2',
      )}
    >
      <span
        className={cn('w-4 shrink-0 text-center text-[11px] font-bold', style.text)}
        aria-hidden="true"
      >
        {style.mark}
      </span>
      <span className="truncate font-medium">{move.san}</span>
      <span className="sr-only">, {style.label}</span>
    </button>
  )
}
