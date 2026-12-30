'use client'

import { Chessboard } from 'react-chessboard'
import { RotateCw } from 'lucide-react'

import { AirplaneIcon } from '@/components/ui/airplane'
import type { GameModel } from '@/lib/game-model'
import { ANALYSIS_PRESETS, type AnalysisPresetKey } from '@/lib/review'

import { ClassificationLegend } from './classification-legend'
import { PresetSwitcher } from './preset-switcher'

export type PendingStatus = 'analyzing' | 'paused' | 'engine-error'

type AnalysisPendingProps = {
  model: GameModel
  status: PendingStatus
  progress: { done: number; total: number }
  presetKey: AnalysisPresetKey
  errorMessage: string | null
  onPresetChange: (key: AnalysisPresetKey) => void
  onCancel: () => void
  onResume: () => void
  onRetry: () => void
}

const PRIMARY_BUTTON =
  'inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brass px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brass/90 focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-surface focus-visible:outline-none'
const OUTLINE_BUTTON =
  'inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground/90 transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none'

export function AnalysisPending({
  model,
  status,
  progress,
  presetKey,
  errorMessage,
  onPresetChange,
  onCancel,
  onResume,
  onRetry,
}: AnalysisPendingProps) {
  const preset = ANALYSIS_PRESETS[presetKey]
  const finalFen = model.fens[model.moves.length]
  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0
  // Each position is capped at the preset's movetime, so this is a true upper bound.
  const maxSecondsLeft =
    status === 'analyzing'
      ? Math.ceil(((progress.total - progress.done) * preset.movetime) / 1000)
      : null

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,430px)] lg:items-start">
      <section aria-label="Game board" className="mx-auto w-full max-w-[620px] lg:mx-0">
        <div className="rounded-xl border border-border bg-surface p-4">
          {status === 'analyzing' ? (
            <>
              <div className="flex items-center gap-2.5">
                <AirplaneIcon className="size-4 animate-spin text-brass" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold">Stockfish is reading the game</h2>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Every position is searched on your device — keep this tab open while it works.
              </p>

              <div
                className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-2"
                role="progressbar"
                aria-label="Analysis progress"
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.done}
              >
                <div
                  className="h-full rounded-full bg-brass transition-[width] duration-300 ease-out"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-sm text-muted-foreground tabular-nums">
                <span>
                  {progress.done} of {progress.total} positions
                </span>
                <span>
                  {pct}%{maxSecondsLeft !== null ? ` · under ${maxSecondsLeft}s left` : ''}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <PresetSwitcher value={presetKey} onChange={onPresetChange} disabled />
                <button type="button" onClick={onCancel} className={OUTLINE_BUTTON}>
                  Pause
                </button>
              </div>
            </>
          ) : status === 'paused' ? (
            <>
              <h2 className="font-display text-base font-semibold">Review paused</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {progress.done} of {progress.total} positions are done and kept. Resume to carry on
                from there — or pick a different depth to start over.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <PresetSwitcher value={presetKey} onChange={onPresetChange} />
                <button type="button" onClick={onResume} className={PRIMARY_BUTTON}>
                  Resume review
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                <AirplaneIcon className="size-4 text-mistake" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold">The engine stopped short</h2>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {errorMessage ??
                  'The Stockfish worker did not finish in this browser. Retrying, or choosing a shallower pass, often helps.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" onClick={onRetry} className={PRIMARY_BUTTON}>
                  <RotateCw className="size-3.5" aria-hidden="true" />
                  Try again
                </button>
                <PresetSwitcher value={presetKey} onChange={onPresetChange} />
              </div>
            </>
          )}
        </div>

        <div className="mt-4 overflow-hidden rounded-lg border border-border opacity-90 shadow-2xl shadow-black/40">
          <Chessboard
            options={{
              id: 'pending-board',
              position: finalFen,
              boardOrientation: 'white',
              allowDragging: false,
              showNotation: true,
              darkSquareStyle: { backgroundColor: 'var(--board-dark)' },
              lightSquareStyle: { backgroundColor: 'var(--board-light)' },
            }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Final position of the game — the board unlocks as soon as the review is ready.
        </p>
      </section>

      <aside className="flex min-w-0 flex-col gap-6">
        <div className="rounded-xl border border-border bg-surface">
          <header className="border-b border-border/70 px-4 py-3">
            <h2 className="font-display text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              How moves get graded
            </h2>
          </header>
          <div className="px-4 py-4">
            <ClassificationLegend />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Each position is searched with Stockfish 17.1 on your device. A move is graded by how
              much winning chance it gave up compared with the engine’s first choice — so the same
              slip costs less in a lost position than in a level one.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Current pass: {preset.blurb.toLowerCase()}. Deeper passes see further ahead but take
              longer.
            </p>
          </div>
        </div>
      </aside>
    </div>
  )
}
