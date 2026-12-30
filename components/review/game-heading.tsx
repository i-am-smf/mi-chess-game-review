'use client'

import { useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'

import type { GameModel } from '@/lib/game-model'
import type { Opening } from '@/lib/openings'
import { cn } from '@/lib/utils'

export function GameHeading({ model, opening }: { model: GameModel; opening: Opening | null }) {
  const { payload, white, black } = model
  const [copied, setCopied] = useState(false)

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(payload.pgn)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const chips: Array<{ key: string; label: string; tone?: 'brass' }> = []
  const site = payload.url.includes('lichess.org') ? 'Lichess' : 'Chess.com'
  if (payload.inProgress || model.resultTag !== '*') {
    chips.push({
      key: 'result',
      label: payload.inProgress ? 'Game in progress' : `${model.resultTag} · ${model.resultLabel}`,
      tone: 'brass',
    })
  }
  if (model.termination) chips.push({ key: 'termination', label: model.termination })
  if (model.dateLabel) chips.push({ key: 'date', label: model.dateLabel })
  if (model.timeControlLabel) chips.push({ key: 'time-control', label: model.timeControlLabel })
  const eco = payload.headers.ECO === '?' ? null : payload.headers.ECO
  const openingLabel = [eco ?? opening?.eco, model.openingName ?? opening?.name].filter(Boolean).join(' · ')
  if (openingLabel) chips.push({ key: 'opening', label: openingLabel })

  return (
    <header className="mb-3">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {white.name}
            {white.rating ? ` (${white.rating})` : ''}{' '}
            <span className="font-normal text-muted-foreground">vs</span> {black.name}
            {black.rating ? ` (${black.rating})` : ''}
          </h1>
          <ul className="mt-2 flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <li
                key={chip.key}
                className={cn(
                  'max-w-full truncate rounded-full border px-2.5 py-1 text-xs',
                  chip.tone === 'brass'
                    ? 'border-brass/30 bg-brass/10 text-brass'
                    : 'border-border bg-surface text-muted-foreground',
                )}
              >
                {chip.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
          <button
            type="button"
            onClick={copyPgn}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground/90 transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
          >
            {copied ? (
              <Check className="size-3.5 text-best" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            {copied ? 'PGN copied' : 'Copy PGN'}
          </button>
          {payload.url ? (
            <a
              href={payload.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground/90 transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
            >
              {site}
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      </div>
    </header>
  )
}
