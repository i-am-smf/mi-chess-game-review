import { formatEval } from '@/lib/review'
import { winPercentForWhite, type EvalView } from '@/lib/win-chance'
import { cn } from '@/lib/utils'

type EvalBarProps = {
  ev: EvalView
  orientation: 'white' | 'black'
  className?: string
}

export function EvalBar({ ev, orientation, className }: EvalBarProps) {
  const whiteShare = Math.min(100, Math.max(0, winPercentForWhite(ev)))
  const whiteOnBottom = orientation === 'white'

  return (
    <div
      role="img"
      aria-label={`Evaluation: ${formatEval(ev)} for White`}
      className={cn(
        'relative w-2.5 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-border',
        className,
      )}
    >
      <div
        className="absolute inset-x-0 bg-foreground transition-[height] duration-500 ease-out"
        style={{
          height: `${whiteShare}%`,
          ...(whiteOnBottom ? { bottom: 0 } : { top: 0 }),
        }}
      />
    </div>
  )
}
