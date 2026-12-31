import Image from 'next/image'
import Link from 'next/link'

import { ThemeSwitcher } from '@/components/theme-switcher'
import { AirplaneIcon } from '@/components/ui/airplane'
import { cn } from '@/lib/utils'

export function BrandMark({ className }: { className?: string }) {
  return (
    <Image
      src="/logo-icon.png"
      alt=""
      width={40}
      height={40}
      className={cn('size-10 shrink-0 object-contain', className)}
      priority
    />
  )
}

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b border-border/70">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brass/60"
        >
          <BrandMark />
          <span className="truncate font-display text-base font-semibold sm:text-lg tracking-tight">Mi-Chess Review</span>
        </Link>
        <div className="flex shrink-0 items-center sm:gap-3">
          {children ?? (
            <div className="hidden items-center gap-2 text-sm text-muted-foreground lg:flex">
              <AirplaneIcon className="size-4 text-brass" aria-hidden="true" />
              Stockfish game review · runs in your browser
            </div>
          )}
          <Link
            href="/games"
            className="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium whitespace-nowrap text-foreground/90 transition-colors hover:text-brass focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
          >
            My games
          </Link>
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  )
}
