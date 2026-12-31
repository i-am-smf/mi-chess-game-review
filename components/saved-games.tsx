'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Search, Trash2 } from 'lucide-react'

import { ANALYSIS_PRESETS } from '@/lib/review'
import {
  listReviews,
  matchesSearch,
  removeReview,
  restoreReview,
  type RemovedReview,
  type ReviewSummary,
} from '@/lib/saved-reviews'
import { cn } from '@/lib/utils'

const RECENT_COUNT = 3
const TEXT_LINK =
  'inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-brass underline decoration-brass/40 underline-offset-4 transition-colors hover:decoration-brass focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none'

function PlayerLine({ side, player, won }: { side: 'white' | 'black'; player: ReviewSummary['white']; won: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className={cn(
          'size-3 shrink-0 rounded-[3px] border',
          side === 'white' ? 'border-black/20 bg-[#f4f1ea]' : 'border-white/30 bg-[#26231f]',
        )}
      />
      <span className={cn('min-w-0 truncate', won ? 'font-semibold' : 'text-foreground/85')}>{player.name}</span>
      {player.rating ? <span className="shrink-0 text-sm text-muted-foreground">({player.rating})</span> : null}
      <span className="ml-auto shrink-0 pl-2 text-sm font-semibold tabular-nums">
        <span className="sr-only">accuracy </span>
        {player.accuracy === null ? '–' : `${player.accuracy.toFixed(1)}%`}
      </span>
    </span>
  )
}

function GameList({ games, onRemove }: { games: ReviewSummary[]; onRemove?: (game: ReviewSummary) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
      {games.map((game) => {
        const details = [
          game.dateLabel,
          game.timeControlLabel,
          `${game.moveCount} ${game.moveCount === 1 ? 'move' : 'moves'}`,
        ].filter(Boolean)
        return (
          <li
            key={game.id}
            className="relative flex min-w-0 flex-col rounded-xl border border-border bg-surface p-4 transition-colors focus-within:border-brass/60 hover:border-brass/50"
          >
            <Link
              href={`/review?saved=${encodeURIComponent(game.id)}`}
              className="flex flex-col gap-1.5 rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-brass/60"
            >
              <PlayerLine side="white" player={game.white} won={game.resultTag === '1-0'} />
              <PlayerLine side="black" player={game.black} won={game.resultTag === '0-1'} />
            </Link>
            <p className="mt-3 truncate text-sm text-foreground/85" title={game.openingName ?? undefined}>
              {[game.resultTag === '*' ? null : game.resultTag.replaceAll('1/2', '½'), game.openingName]
                .filter(Boolean)
                .join(' · ') || 'No result given'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{details.join(' · ')}</p>
            <div className="mt-auto flex min-h-11 items-end justify-between gap-2 pt-1 text-xs text-muted-foreground">
              <span>
                Reviewed{' '}
                {new Date(game.reviewedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}{' '}
                · {ANALYSIS_PRESETS[game.presetKey].label}
              </span>
              {onRemove ? (
                <button
                  type="button"
                  aria-label={`Remove ${game.white.name} vs ${game.black.name}`}
                  title="Remove"
                  onClick={() => onRemove(game)}
                  className="relative z-10 -mr-2.5 -mb-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** The latest few reviews, for the home page. Takes no space until there is one. */
export function RecentGames() {
  const [games, setGames] = useState<ReviewSummary[]>([])

  useEffect(() => {
    listReviews().then(setGames, () => undefined)
  }, [])

  if (games.length === 0) return null
  return (
    <section aria-labelledby="recent-games" className="border-b border-border/70 bg-surface/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="recent-games" className="font-display text-2xl font-semibold tracking-tight">
            Your recent reviews
          </h2>
          <Link href="/games" className={TEXT_LINK}>
            {games.length === 1 ? 'Open My games' : `See all ${games.length} games`}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
        <GameList games={games.slice(0, RECENT_COUNT)} />
      </div>
    </section>
  )
}

export function SavedGames() {
  const [games, setGames] = useState<ReviewSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState<RemovedReview | null>(null)

  const refresh = () =>
    listReviews().then(setGames, () =>
      setError('This browser won’t let the site read saved games. Private windows often block this.'),
    )

  useEffect(() => {
    refresh()
  }, [])

  const remove = async (game: ReviewSummary) => {
    setError(null)
    try {
      setRemoved(await removeReview(game.id))
      await refresh()
    } catch {
      setError('We couldn’t remove that game. Try again.')
    }
  }

  const undo = async () => {
    if (!removed) return
    setError(null)
    try {
      await restoreReview(removed)
      setRemoved(null)
      await refresh()
    } catch {
      setError('We couldn’t bring that game back. Try again.')
    }
  }

  const shown = games?.filter((game) => matchesSearch(game, query.trim())) ?? []

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">My games</h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            Every review you finish is saved here, in this browser. Open one to go straight back to it.
          </p>
        </div>
        {games && games.length > 0 ? (
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Search your games</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Player, opening or date"
              className="h-11 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground/70 focus:border-brass/70 focus:ring-2 focus:ring-brass/25 sm:text-sm"
            />
          </label>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-6 text-sm text-blunder">
          {error}
        </p>
      ) : null}
      <div role="status">
        {removed ? (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            Removed {removed.summary.white.name} vs {removed.summary.black.name}.
            <button type="button" onClick={undo} className={TEXT_LINK}>
              Undo
            </button>
          </p>
        ) : null}
      </div>

      <div className="mt-6">
        {games === null ? null : games.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center">
            <h2 className="font-display text-xl font-semibold">No reviews yet</h2>
            <p className="mt-2 text-muted-foreground">Review a game and it will show up here on its own.</p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-brass px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brass/90 focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
            >
              Review a game
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <p className="text-muted-foreground">No saved game matches “{query.trim()}”.</p>
        ) : (
          <GameList games={shown} onRemove={remove} />
        )}
      </div>
    </div>
  )
}
