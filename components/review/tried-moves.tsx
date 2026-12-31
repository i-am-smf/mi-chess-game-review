import type { MoveReview } from '@/lib/review'
import type { TriedLine } from '@/lib/tried-line'
import { cn } from '@/lib/utils'

import { ClassificationBadge, CLASSIFICATION_STYLES } from './classification'

/** The moves of a tried line, each one a way back to that point. */
export function TriedMoves({
  line,
  reviews,
  onSelect,
}: {
  line: TriedLine
  reviews: Array<MoveReview | null>
  onSelect: (step: number) => void
}) {
  return (
    <ol aria-label="Your line" className="scroll-slim flex max-h-32 w-full flex-wrap gap-1 overflow-y-auto">
      {line.moves.map((move, index) => {
        const ply = line.rootPly + index + 1
        const review = reviews[index]
        const active = line.step === index + 1
        const number = move.color === 'w' ? `${Math.ceil(ply / 2)}.` : index === 0 ? `${Math.ceil(ply / 2)}…` : null
        return (
          <li key={ply}>
            <button
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => onSelect(index + 1)}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none',
                active ? 'bg-brass/15 ring-1 ring-brass/40 ring-inset' : 'text-foreground/85 hover:bg-surface-2',
              )}
            >
              {number ? <span className="text-muted-foreground tabular-nums">{number}</span> : null}
              {move.san}
              {review ? (
                <>
                  <ClassificationBadge classification={review.classification} className="size-4" />
                  <span className="sr-only">, {CLASSIFICATION_STYLES[review.classification].label}</span>
                </>
              ) : null}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
