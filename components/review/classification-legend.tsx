import { cn } from '@/lib/utils'
import { CLASSIFICATION_ORDER } from '@/lib/review'

import { CLASSIFICATION_STYLES } from './classification'

export function ClassificationLegend({ className }: { className?: string }) {
  return (
    <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-3', className)}>
      {CLASSIFICATION_ORDER.map((key) => {
        const style = CLASSIFICATION_STYLES[key]
        return (
          <li key={key} className="flex items-center gap-2 text-muted-foreground">
            <span
              className={cn(
                'inline-flex size-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold',
                style.chip,
              )}
              aria-hidden="true"
            >
              {style.mark}
            </span>
            <span>{style.label}</span>
          </li>
        )
      })}
    </ul>
  )
}
