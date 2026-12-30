import Link from 'next/link'

import { cn } from '@/lib/utils'

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <rect
        x="0.75"
        y="0.75"
        width="22.5"
        height="22.5"
        rx="6"
        fill="var(--color-surface-2)"
        stroke="var(--color-brass)"
        strokeOpacity="0.5"
        strokeWidth="1.5"
      />
      <rect x="4.5" y="12.5" width="7" height="7" rx="1.6" fill="var(--color-foreground)" />
      <rect x="4.5" y="4.5" width="7" height="7" rx="1.6" fill="var(--color-brass)" />
      <rect
        x="12.5"
        y="4.5"
        width="7"
        height="7"
        rx="1.6"
        fill="var(--color-brass)"
        fillOpacity="0.55"
      />
    </svg>
  )
}

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b border-border/70">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brass/60"
        >
          <BrandMark />
          <span className="font-display text-lg font-semibold tracking-tight">Postmortem</span>
        </Link>
        {children ?? (
          <p className="hidden text-sm text-muted-foreground sm:block">
            Stockfish game review · runs in your browser
          </p>
        )}
      </div>
    </header>
  )
}
