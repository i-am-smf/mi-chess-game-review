'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, RotateCw } from 'lucide-react'

import { AirplaneIcon } from '@/components/ui/airplane'
import { StockfishEngine } from '@/lib/engine'
import { INVALID_LINK_MESSAGE, parseGameLink } from '@/lib/game-link'
import { buildGameModel, type GameModel } from '@/lib/game-model'
import type { GamePayload } from '@/lib/game-types'
import { PauseGate } from '@/lib/pause-gate'
import { analyzeGame, type AnalysisPresetKey, type GameAnalysis } from '@/lib/review'

import { AnalysisPending, type PendingStatus } from './analysis-pending'
import { AnalysisView } from './analysis-view'
import { GameHeading } from './game-heading'

type ViewStatus = 'fetching' | 'analyzing' | 'paused' | 'done' | 'error'

const DEFAULT_PRESET: AnalysisPresetKey = 'balanced'

export function ReviewWorkspace({ initialUrl }: { initialUrl: string }) {
  const [model, setModel] = useState<GameModel | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [fetchAttempt, setFetchAttempt] = useState(0)
  const [status, setStatus] = useState<ViewStatus>('fetching')
  const [presetKey, setPresetKey] = useState<AnalysisPresetKey>(DEFAULT_PRESET)
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [engineError, setEngineError] = useState<string | null>(null)
  const [runAttempt, setRunAttempt] = useState(0)
  const pauseGateRef = useRef<PauseGate | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    setModel(null)
    setAnalysis(null)
    setFetchError(null)
    setEngineError(null)
    setStatus('fetching')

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

        const built = buildGameModel(data as GamePayload)
        if (!built) {
          setFetchError('We couldn’t replay the moves of this game. It may use a format we don’t support yet.')
          setStatus('error')
          return
        }

        setModel(built)
        setStatus('analyzing')
      } catch (error) {
        if (cancelled) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        setFetchError('We couldn’t reach the review service. Check your connection and try again.')
        setStatus('error')
      }
    }

    load()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [initialUrl, fetchAttempt])

  useEffect(() => {
    if (!model) return
    let cancelled = false
    const engine = new StockfishEngine()
    // Pausing holds this run between positions instead of ending it. Keeping the same
    // engine alive also keeps its hash table, which later evaluations depend on.
    const pauseGate = new PauseGate()
    pauseGateRef.current = pauseGate

    setEngineError(null)
    setProgress({ done: 0, total: model.moves.length + 1 })

    analyzeGame(model, engine, {
      presetKey,
      shouldAbort: () => cancelled,
      waitWhilePaused: () => pauseGate.wait(),
      onProgress: (next) => {
        if (!cancelled) setProgress({ done: next.done, total: next.total })
      },
    })
      .then((result) => {
        if (cancelled) return
        setAnalysis(result)
        setStatus('done')
      })
      .catch(() => {
        if (cancelled) return
        setEngineError(
          'The Stockfish engine stopped before finishing this game. Retrying, or switching to a shallower pass, often helps.',
        )
        setStatus('error')
      })
      .finally(() => {
        engine.dispose()
      })

    return () => {
      cancelled = true
      pauseGate.resume()
      engine.dispose()
    }
  }, [model, presetKey, runAttempt])

  const handlePresetChange = (key: AnalysisPresetKey) => {
    if (key === presetKey || !model) return
    setPresetKey(key)
    setAnalysis(null)
    setProgress({ done: 0, total: model.moves.length + 1 })
    setStatus('analyzing')
  }

  const backLink = (
    <Link
      href="/"
      className="mb-6 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Review another game
    </Link>
  )

  if (!model) {
    if (status === 'error') {
      return (
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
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
                Paste another link
              </Link>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        {backLink}
        <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-border bg-surface px-6 py-12 text-center">
          <AirplaneIcon className="size-6 animate-spin text-brass" aria-hidden="true" />
          <h1 className="mt-4 font-display text-xl font-semibold tracking-tight">
            Pulling the game from Chess.com
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Fetching the moves and headers for{' '}
            <span className="break-all text-foreground/80">{initialUrl}</span>
          </p>
        </div>
      </div>
    )
  }

  const pendingStatus: PendingStatus =
    status === 'paused' ? 'paused' : status === 'error' ? 'engine-error' : 'analyzing'

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      {backLink}
      <GameHeading model={model} />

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
