'use client'

import { useId, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AirplaneIcon } from '@/components/ui/airplane'
import { COMPUTER_GAME_MESSAGE, INVALID_LINK_MESSAGE, parseGameLink } from '@/lib/game-link'

export const SAMPLE_GAME_URL = 'https://www.chess.com/game/live/143794187486'

export function LinkForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter()
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const go = (raw: string) => {
    const link = parseGameLink(raw)
    if (!link) {
      setError(INVALID_LINK_MESSAGE)
      return
    }
    if (link.kind === 'computer') {
      setError(COMPUTER_GAME_MESSAGE)
      return
    }
    setError(null)
    startTransition(() => {
      router.push(`/review?url=${encodeURIComponent(raw.trim())}`)
    })
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        go(value)
      }}
      className="w-full"
    >
      <label htmlFor={inputId} className="sr-only">
        Chess.com game link
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <AirplaneIcon
            className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus={autoFocus}
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              if (error) setError(null)
            }}
            placeholder="https://www.chess.com/game/live/…"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-14 w-full rounded-xl border border-border bg-surface pr-4 pl-11 text-base text-foreground transition-colors outline-none placeholder:text-muted-foreground/70 focus:border-brass/70 focus:ring-2 focus:ring-brass/25 aria-invalid:border-blunder/70"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-xl bg-brass px-6 font-display text-base font-semibold text-primary-foreground transition-colors hover:bg-brass/90 focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none disabled:opacity-70"
        >
          {isPending ? (
            <AirplaneIcon className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {isPending ? 'Opening…' : 'Review game'}
          {!isPending && <AirplaneIcon className="size-4" aria-hidden="true" />}
        </button>
      </div>

      {error ? (
        <p id={errorId} role="alert" className="mt-3 text-sm text-blunder">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <p>
          No link handy?{' '}
          <button
            type="button"
            onClick={() => {
              setValue(SAMPLE_GAME_URL)
              go(SAMPLE_GAME_URL)
            }}
            className="inline-flex min-h-11 items-center rounded-sm font-medium text-brass underline decoration-brass/40 underline-offset-4 transition-colors hover:decoration-brass focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
          >
            Try a sample game
          </button>
        </p>
        <p className="text-muted-foreground/80">Public live and daily games work.</p>
      </div>
    </form>
  )
}
