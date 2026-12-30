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

function PlayerColumn({
  side,
  name,
  report,
}: {
  side: 'white' | 'black'
  name: string
  report: PlayerReport
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'size-3 shrink-0 rounded-[3px] border border-border',
            side === 'white' ? 'bg-foreground' : 'bg-surface-2',
          )}
          aria-hidden="true"
        />
        <p className="truncate text-sm font-medium">{name}</p>
      </div>
      <p className="mt-2 flex items-baseline gap-1">
        <span className="font-display text-4xl font-semibold tracking-tight tabular-nums">
          {report.accuracy === null ? '—' : report.accuracy.toFixed(1)}
        </span>
        {report.accuracy !== null ? (
          <span className="text-sm text-muted-foreground">%</span>
        ) : null}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        accuracy · {report.moves} {report.moves === 1 ? 'move' : 'moves'}
      </p>

      <ul className="mt-3 space-y-1">
        {CLASSIFICATION_ORDER.map((key) => {
          const count = report.counts[key]
          if (count === 0) return null
          const style = CLASSIFICATION_STYLES[key]
          return (
            <li key={key} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className={cn('inline-flex w-4 justify-center font-bold', style.text)} aria-hidden="true">
                  {style.mark}
                </span>
                {style.label}
              </span>
              <span className="font-semibold tabular-nums">{count}</span>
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
          Review
        </h2>
        <PresetSwitcher value={analysis.presetKey} onChange={onPresetChange} />
      </header>

      <div className="px-4 py-4">
        <p className="text-sm leading-relaxed text-muted-foreground">{verdictLine(model, analysis)}</p>

        <div className="mt-4 grid grid-cols-2 gap-5">
          <PlayerColumn side="white" name={model.white.name} report={analysis.white} />
          <PlayerColumn side="black" name={model.black.name} report={analysis.black} />
        </div>

        <p className="mt-4 border-t border-border/70 pt-3 text-xs leading-relaxed text-muted-foreground">
          Stockfish 17.1 running locally · {preset.blurb}. Accuracy is derived from the winning
          chances each move gave up compared with the engine’s first choice.
        </p>
      </div>
    </section>
  )
}
