import { CLASSIFICATION_ORDER } from '@/lib/review'
import { cn } from '@/lib/utils'

import { ClassificationBadge, CLASSIFICATION_STYLES } from './classification'

export function ClassificationLegend({ className }: { className?: string }) {
  return (
    <ul className={cn('grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-3', className)}>
      {CLASSIFICATION_ORDER.map((key) => (
        <li key={key} className="flex items-center gap-2 text-muted-foreground">
          <ClassificationBadge classification={key} />
          <span>{CLASSIFICATION_STYLES[key].label}</span>
        </li>
      ))}
    </ul>
  )
}
