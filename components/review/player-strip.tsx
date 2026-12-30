import { cn } from '@/lib/utils'

const START_COUNTS = { q: 1, r: 2, b: 2, n: 2, p: 8 } as const
const VALUES = { q: 9, r: 5, b: 3, n: 3, p: 1 } as const
// The text variant stops phones from drawing the pawn as an emoji.
const GLYPHS = { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟\uFE0E' } as const
const ORDER = ['q', 'r', 'b', 'n', 'p'] as const

function material(fen: string, color: 'white' | 'black') {
  const board = fen.split(' ')[0]
  const count = (piece: string) => board.split(piece).length - 1
  let captured = ''
  let lead = 0
  for (const piece of ORDER) {
    const whites = count(piece.toUpperCase())
    const blacks = count(piece)
    const theirs = color === 'white' ? blacks : whites
    captured += GLYPHS[piece].repeat(Math.max(0, START_COUNTS[piece] - theirs))
    lead += VALUES[piece] * (color === 'white' ? whites - blacks : blacks - whites)
  }
  return { captured, lead }
}

export function PlayerStrip({
  color,
  name,
  rating,
  accuracy,
  fen,
}: {
  color: 'white' | 'black'
  name: string
  rating: number | null
  accuracy: number | null
  fen: string
}) {
  const { captured, lead } = material(fen, color)
  return (
    <div className="flex h-12 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            'size-4 shrink-0 rounded border',
            color === 'white' ? 'border-black/20 bg-[#f4f1ea]' : 'border-white/30 bg-[#26231f]',
          )}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="truncate text-sm leading-tight font-semibold">
            {name}
            {rating !== null ? <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{rating}</span> : null}
          </p>
          <p className="h-4 truncate text-sm leading-4 text-muted-foreground" aria-hidden="true">
            <span className="tracking-[-0.12em]">{captured}</span>
            {lead > 0 ? <span className="ml-1.5 text-xs font-semibold">+{lead}</span> : null}
          </p>
        </div>
      </div>
      {accuracy !== null ? (
        <span
          title="Accuracy"
          className="shrink-0 rounded-md border border-border bg-surface px-2 py-0.5 text-sm font-semibold tabular-nums"
        >
          {accuracy.toFixed(1)}
          <span className="sr-only"> accuracy</span>
        </span>
      ) : null}
    </div>
  )
}
