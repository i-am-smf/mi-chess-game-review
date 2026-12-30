import type { GameModel } from '@/lib/game-model'
import {
  ANALYSIS_PRESETS,
  CLASSIFICATION_ORDER,
  type AnalysisPresetKey,
  type GameAnalysis,
  type PlayerReport,
} from '@/lib/review'
import { cn } from '@/lib/utils'

import { CLASSIFICATION_STYLES } from './classification'
import { PresetSwitcher } from './preset-switcher'

type SummaryPanelProps = {
  model: GameModel
  analysis: GameAnalysis
  onPresetChange: (key: AnalysisPresetKey) => void
}

function verdictLine(model: GameModel, analysis: GameAnalysis): string {
  const white = analysis.white.accuracy
  const black = analysis.black.accuracy
  if (white === null || black === null) {
    return 'Only one side got to move in this game, so there is just one score to show.'
  }
  const gap = white - black
  if (Math.abs(gap) < 1.5) {
    return 'Dead even — both players finished within a point and a half of each other.'
  }
  const leader = gap > 0 ? model.white.name : model.black.name
  const best = Math.max(white, black).toFixed(1)
  const other = Math.min(white, black).toFixed(1)
  return `${leader} played the cleaner game: ${best}% accuracy against ${other}%.`
}

function AccuracyCard({
  side,
  name,
  report,
}: {
  side: 'white' | 'black'
  name: string
  report: PlayerReport
}) {
  const isWhite = side === 'white'

  return (
    <div
      className={cn(
        'min-w-0 rounded-xl px-3.5 py-3 sm:px-4 sm:py-3.5',
        isWhite ? 'bg-foreground text-background' : 'border border-border bg-surface-2 text-foreground',
      )}
    >
      <p className={cn('truncate text-xs font-medium', isWhite ? 'text-background/70' : 'text-muted-foreground')}>
        {name}
      </p>
      <p className="mt-1 flex items-baseline gap-1">
        <span className="font-display text-4xl font-semibold tracking-tight tabular-nums sm:text-[2.6rem]">
          {report.accuracy === null ? '—' : report.accuracy.toFixed(1)}
        </span>
      </p>
      <p className={cn('mt-0.5 text-xs', isWhite ? 'text-background/65' : 'text-muted-foreground')}>
        accuracy · {report.moves} {report.moves === 1 ? 'move' : 'moves'}
      </p>
    </div>
  )
}

function ClassificationTable({
  white,
  black,
}: {
  white: PlayerReport
  black: PlayerReport
}) {
  return (
    <div className="min-w-0">
      <div className="mb-2 grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 px-1 text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
        <span className="text-center">White</span>
        <span className="text-center">Moves</span>
        <span className="text-center">Black</span>
      </div>
      <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/80">
        {CLASSIFICATION_ORDER.map((key) => {
          const style = CLASSIFICATION_STYLES[key]
          const whiteCount = white.counts[key]
          const blackCount = black.counts[key]
          return (
            <li
              key={key}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 px-2 py-2 sm:px-3"
            >
              <span className="text-center text-sm font-semibold tabular-nums">{whiteCount}</span>
              <span className="flex min-w-0 items-center justify-center gap-2">
                <span
                  className={cn(
                    'inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold',
                    style.chip,
                  )}
                  aria-hidden="true"
                >
                  {style.mark}
                </span>
                <span className="truncate text-sm text-foreground/90">{style.label}</span>
              </span>
              <span className="text-center text-sm font-semibold tabular-nums">{blackCount}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function SummaryPanel({ model, analysis, onPresetChange }: SummaryPanelProps) {
  const preset = ANALYSIS_PRESETS[analysis.presetKey]

  return (
    <section aria-labelledby="summary-heading" className="rounded-xl border border-border bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
        <h2
          id="summary-heading"
          className="font-display text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase"
        >
          Game report
        </h2>
        <PresetSwitcher value={analysis.presetKey} onChange={onPresetChange} />
      </header>

      <div className="px-4 py-4">
        <p className="text-sm leading-relaxed text-muted-foreground">{verdictLine(model, analysis)}</p>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(16rem,1.1fr)] lg:items-start">
          <div className="grid grid-cols-2 gap-3">
            <AccuracyCard side="white" name={model.white.name} report={analysis.white} />
            <AccuracyCard side="black" name={model.black.name} report={analysis.black} />
          </div>
          <ClassificationTable white={analysis.white} black={analysis.black} />
        </div>

        <p className="mt-4 border-t border-border/70 pt-3 text-xs leading-relaxed text-muted-foreground">
          Stockfish 17.1 running locally · {preset.blurb}. Accuracy is derived from the winning
          chances each move gave up compared with the engine’s first choice.
        </p>
      </div>
    </section>
  )
}
