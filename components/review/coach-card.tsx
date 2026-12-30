import type { ReactNode } from 'react'

import type { CoachNote } from '@/lib/coach'
import type { Classification } from '@/lib/review'

import { ClassificationBadge, CLASSIFICATION_STYLES } from './classification'

export function CoachCard({
  classification,
  note,
  evaluation,
  children,
}: {
  classification: Classification | null
  note: CoachNote
  evaluation?: string
  /** Action buttons. */
  children?: ReactNode
}) {
  const color = classification ? CLASSIFICATION_STYLES[classification].color : 'var(--brass)'
  return (
    <section
      aria-label="Coach"
      className="rounded-xl border bg-surface p-4"
      style={{
        borderColor: `color-mix(in srgb, ${color} 45%, var(--border))`,
        backgroundImage: `linear-gradient(120deg, color-mix(in srgb, ${color} 16%, transparent), transparent 60%)`,
      }}
    >
      <div className="flex min-h-20 items-start gap-3">
        {classification ? <ClassificationBadge classification={classification} className="mt-0.5 size-8" /> : null}
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="font-display text-lg leading-snug font-semibold">{note.title}</p>
          {note.detail ? <p className="mt-1 text-sm leading-relaxed text-foreground/80">{note.detail}</p> : null}
        </div>
        {evaluation ? (
          <span className="shrink-0 rounded-md bg-surface-2 px-2 py-1 text-sm font-semibold tabular-nums">
            {evaluation}
          </span>
        ) : null}
      </div>
      {children ? <div className="mt-3 flex flex-wrap gap-2">{children}</div> : null}
    </section>
  )
}
