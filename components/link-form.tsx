'use client'

import { useId, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AirplaneIcon } from '@/components/ui/airplane'
import { readGameInput } from '@/lib/game-input'

export const SAMPLE_GAME_URL = 'https://www.chess.com/game/live/143794187486'

export function LinkForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter()
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const go = (raw: string) => {
    const input = readGameInput(raw)
    if (!input.ok) {
      setError(input.message)
      return
    }
    setError(null)
    startTransition(() => {
      router.push(input.href)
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
        Game link, PGN or moves
      </label>
      <div className="flex flex-col gap-2.5">
        <div className="relative min-w-0">
          <AirplaneIcon
            className="pointer-events-none absolute top-[19px] left-4 size-[18px] text-muted-foreground"
            aria-hidden="true"
          />
          <textarea
            id={inputId}
            rows={3}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus={autoFocus}
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              if (error) setError(null)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
              event.preventDefault()
              go(value)
            }}
            placeholder={'Paste a game link\nor the moves: 1. e4 e5 2. Nf3 Nc6 …'}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="scroll-slim block min-h-24 w-full resize-y rounded-xl border border-border bg-surface py-4 pr-4 pl-11 text-base text-foreground transition-colors outline-none placeholder:text-muted-foreground/70 focus:border-brass/70 focus:ring-2 focus:ring-brass/25 aria-invalid:border-blunder/70"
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
          No game handy?{' '}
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
        <p className="text-muted-foreground/80">Chess.com and Lichess links, PGN or plain moves.</p>
      </div>
    </form>
  )
}
