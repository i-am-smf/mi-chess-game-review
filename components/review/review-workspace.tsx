'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, RotateCw } from 'lucide-react'

import { AirplaneIcon } from '@/components/ui/airplane'
import { startEngines } from '@/lib/engine'
import { INVALID_LINK_MESSAGE, parseGameLink } from '@/lib/game-link'
import { buildGameModel, type GameModel } from '@/lib/game-model'
import { pgnFromHash } from '@/lib/game-input'
import type { GamePayload } from '@/lib/game-types'
import { loadOpeningBook } from '@/lib/openings'
import { parseMovesText } from '@/lib/pgn'
import { PauseGate } from '@/lib/pause-gate'
import { analyzeGame, withPublishedAccuracy, type AnalysisPresetKey, type GameAnalysis } from '@/lib/review'
import { loadReview, reviewIdFor, saveReview, type SavedReview } from '@/lib/saved-reviews'

import { AnalysisPending, type PendingStatus } from './analysis-pending'
import { AnalysisView } from './analysis-view'
import { GameHeading } from './game-heading'

type ViewStatus = 'fetching' | 'analyzing' | 'paused' | 'done' | 'error'

const DEFAULT_PRESET: AnalysisPresetKey = 'balanced'

export function ReviewWorkspace({ initialUrl, savedId }: { initialUrl: string; savedId: string }) {
  const [model, setModel] = useState<GameModel | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [fetchAttempt, setFetchAttempt] = useState(0)
  const [status, setStatus] = useState<ViewStatus>('fetching')
  const [presetKey, setPresetKey] = useState<AnalysisPresetKey>(DEFAULT_PRESET)
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [engineError, setEngineError] = useState<string | null>(null)
  const [runAttempt, setRunAttempt] = useState(0)
  // A saved review opens finished; the engine only runs for a new game or another depth.
  const [needsRun, setNeedsRun] = useState(false)
  const [saveState, setSaveState] = useState<'saved' | 'failed' | null>(null)
  const pauseGateRef = useRef<PauseGate | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    setModel(null)
    setAnalysis(null)
    setFetchError(null)
    setEngineError(null)
    setNeedsRun(false)
    setSaveState(null)
    setStatus('fetching')

    const openGame = (loaded: GamePayload, saved: SavedReview | null) => {
      const payload = {
        ...loaded,
        publishedAccuracy: loaded.publishedAccuracy ?? saved?.payload.publishedAccuracy,
        clocks: loaded.clocks ?? saved?.payload.clocks,
      }
      const built = buildGameModel(payload)
      if (!built) {
        setFetchError('We couldn’t replay the moves of this game. It may use a format we don’t support yet.')
        setStatus('error')
        return
      }
      setModel(built)
      // A game still being played may have gained moves since its review was saved.
      if (saved?.analysis && saved.payload.moves.join(' ') === payload.moves.join(' ')) {
        setPresetKey(saved.analysis.presetKey)
        const review = withPublishedAccuracy(saved.analysis, built, payload.publishedAccuracy)
        setAnalysis(review)
        setSaveState('saved')
        setStatus('done')
        // Same moves, but the game has ended, been scored by Chess.com or gained clock times since: keep that too.
        const ended = saved.payload.inProgress && !payload.inProgress
        const scored = payload.publishedAccuracy && !saved.payload.publishedAccuracy
        const timed = payload.clocks && !saved.payload.clocks
        if (ended || scored || timed) saveReview(built, review).catch(() => undefined)
        return
      }
      setNeedsRun(true)
      setStatus('analyzing')
    }

    const openNewGame = async (payload: GamePayload) => {
      const saved = await loadReview(reviewIdFor(payload)).catch(() => null)
      if (!cancelled) openGame(payload, saved)
    }

    const stop = () => {
      cancelled = true
      controller.abort()
    }

    if (savedId) {
      loadReview(savedId)
        .catch(() => null)
        .then((saved) => {
          if (cancelled) return
          if (saved) return openGame(saved.payload, saved)
          setFetchError('This review isn’t saved in this browser. It may have been removed, or saved on another device.')
          setStatus('error')
        })
      return stop
    }

    const pasted = initialUrl ? null : pgnFromHash(window.location.hash)
    if (pasted) {
      const parsed = parseMovesText(pasted)
      if (parsed.ok) openNewGame(parsed.game)
      else {
        setFetchError(parsed.message)
        setStatus('error')
      }
      return stop
    }

    if (!parseGameLink(initialUrl)) {
      setFetchError(INVALID_LINK_MESSAGE)
      setStatus('error')
      return
    }

    const load = async () => {
      try {
        const response = await fetch(`/api/game?url=${encodeURIComponent(initialUrl)}`, {
          signal: controller.signal,
        })
        const data = await response.json().catch(() => null)
        if (cancelled) return

        if (!response.ok || !data || data.error) {
          setFetchError(data?.error?.message ?? 'We couldn’t load that game. Try again in a moment.')
          setStatus('error')
          return
        }

        await openNewGame(data as GamePayload)
      } catch (error) {
        if (cancelled) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setFetchError('We couldn’t reach the review service. Check your connection and try again.')
        setStatus('error')
      }
    }

    load()
    return stop
  }, [initialUrl, savedId, fetchAttempt])

  useEffect(() => {
    if (!model || !needsRun) return
    let cancelled = false
    const engines = startEngines()
    // Pausing holds this run between positions instead of ending it. Keeping the same
    // engines alive also keeps their hash tables, which later evaluations depend on.
    const pauseGate = new PauseGate()
    pauseGateRef.current = pauseGate

    setEngineError(null)
    setProgress({ done: 0, total: model.moves.length + 1 })

    loadOpeningBook()
      // A review without book moves beats no review at all.
      .catch(() => undefined)
      .then((book) =>
        analyzeGame(model, engines, {
          presetKey,
          book,
          shouldAbort: () => cancelled,
          waitWhilePaused: () => pauseGate.wait(),
          onProgress: (next) => {
            if (!cancelled) setProgress({ done: next.done, total: next.total })
          },
        }),
      )
      .then((analyzed) => {
        if (cancelled) return
        const result = withPublishedAccuracy(analyzed, model, model.payload.publishedAccuracy)
        setAnalysis(result)
        setStatus('done')
        saveReview(model, result).then(
          () => !cancelled && setSaveState('saved'),
          () => !cancelled && setSaveState('failed'),
        )
      })
      .catch(() => {
        if (cancelled) return
        setEngineError(
          'The Stockfish engine stopped before finishing this game. Retrying, or switching to a shallower pass, often helps.',
        )
        setStatus('error')
      })
      .finally(() => {
        engines.forEach((engine) => engine.dispose())
      })

    return () => {
      cancelled = true
      pauseGate.resume()
      engines.forEach((engine) => engine.dispose())
    }
  }, [model, needsRun, presetKey, runAttempt])

  const handlePresetChange = (key: AnalysisPresetKey) => {
    if (key === presetKey || !model) return
    setPresetKey(key)
    setNeedsRun(true)
    setSaveState(null)
    setAnalysis(null)
    setProgress({ done: 0, total: model.moves.length + 1 })
    setStatus('analyzing')
  }

  const backLink = (
    <Link
      href="/"
      className="mb-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Review another game
    </Link>
  )

  if (!model) {
    if (status === 'error') {
      return (
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
          {backLink}
          <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-6 sm:p-8">
            <AirplaneIcon className="size-6 text-mistake" aria-hidden="true" />
            <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">
              We couldn’t load that game
            </h1>
            <p className="mt-2 leading-relaxed text-muted-foreground">{fetchError}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setFetchAttempt((value) => value + 1)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brass px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brass/90 focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none"
              >
                <RotateCw className="size-3.5" aria-hidden="true" />
                Try again
              </button>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground/90 transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
              >
                Paste another game
              </Link>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        {backLink}
        <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-border bg-surface px-6 py-12 text-center">
          <AirplaneIcon className="size-6 animate-spin text-brass" aria-hidden="true" />
          <h1 className="mt-4 font-display text-xl font-semibold tracking-tight">
            {savedId ? 'Opening your review' : 'Fetching the game'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            <span className="break-all">{initialUrl}</span>
          </p>
        </div>
      </div>
    )
  }

  const pendingStatus: PendingStatus =
    status === 'paused' ? 'paused' : status === 'error' ? 'engine-error' : 'analyzing'

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {backLink}
        <p role="status" className="text-sm text-muted-foreground">
          {saveState === 'saved' ? (
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-best" aria-hidden="true" />
              Saved to My games
            </span>
          ) : saveState === 'failed' ? (
            'This browser wouldn’t save this review.'
          ) : null}
        </p>
      </div>
      <GameHeading model={model} opening={analysis?.opening ?? null} />

      {status === 'done' && analysis ? (
        <AnalysisView model={model} analysis={analysis} onPresetChange={handlePresetChange} />
      ) : (
        <AnalysisPending
          model={model}
          status={pendingStatus}
          progress={progress}
          presetKey={presetKey}
          errorMessage={engineError}
          onPresetChange={handlePresetChange}
          onCancel={() => {
            pauseGateRef.current?.pause()
            // The run may have just ended with its result not drawn yet; keep that result.
            setStatus((current) => (current === 'analyzing' ? 'paused' : current))
          }}
          onResume={() => {
            pauseGateRef.current?.resume()
            setStatus((current) => (current === 'paused' ? 'analyzing' : current))
          }}
          onRetry={() => {
            setStatus('analyzing')
            setRunAttempt((value) => value + 1)
          }}
        />
      )}
    </div>
  )
}
