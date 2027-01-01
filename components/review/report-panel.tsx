import type { ReactNode } from 'react'

import type { GameModel } from '@/lib/game-model'
import {
  ANALYSIS_PRESETS,
  CLASSIFICATION_ORDER,
  PHASE_ORDER,
  countedAs,
  type AnalysisPresetKey,
  type Classification,
  type GameAnalysis,
  type GamePhase,
  type PlayerReport,
} from '@/lib/review'
import { cn } from '@/lib/utils'

import { ClassificationBadge, CLASSIFICATION_STYLES } from './classification'
import { PresetSwitcher } from './preset-switcher'

type ReportPanelProps = {
  model: GameModel
  analysis: GameAnalysis
  onPresetChange: (key: AnalysisPresetKey) => void
  /** Jumps the board to that player's next move with this grade. */
  onFind: (color: 'w' | 'b', classification: Classification) => void
}

const PHASE_LABELS: Record<GamePhase, string> = {
  opening: 'Opening',
  middlegame: 'Middlegame',
  endgame: 'Endgame',
}

/** Forced moves are counted with the best ones, as in Chess.com's report. */
const ROWS = CLASSIFICATION_ORDER.filter((key) => countedAs(key) === key)

function Row({ label, white, black }: { label: ReactNode; white: ReactNode; black: ReactNode }) {
  return (
    <li className="grid grid-cols-[minmax(0,1.2fr)_1fr_1fr] items-center gap-2 py-1">
      <span className="flex min-w-0 items-center gap-2 text-sm text-foreground/90">{label}</span>
      <span className="flex justify-center">{white}</span>
      <span className="flex justify-center">{black}</span>
    </li>
  )
}

function ScoreBox({ side, children }: { side: 'white' | 'black'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-20 justify-center rounded-lg border px-3 py-1.5 font-display text-xl font-semibold tabular-nums',
        side === 'white' ? 'border-black/10 bg-[#f4f1ea] text-[#1c1a17]' : 'border-white/15 bg-[#26231f] text-[#f4f1ea]',
      )}
    >
      {children}
    </span>
  )
}

function PhaseGrade({ grade }: { grade: Classification | null }) {
  if (!grade) return <span className="text-sm text-muted-foreground">–</span>
  return (
    <span title={CLASSIFICATION_STYLES[grade].label}>
      <ClassificationBadge classification={grade} className="size-6" />
      <span className="sr-only">{CLASSIFICATION_STYLES[grade].label}</span>
    </span>
  )
}

export function ReportPanel({ model, analysis, onPresetChange, onFind }: ReportPanelProps) {
  const { white, black } = analysis
  const fromChessCom = analysis.accuracySource === 'chess.com'

  const count = (color: 'w' | 'b', report: PlayerReport, key: Classification) => {
    const total = report.counts[key]
    const { label, color: tone } = CLASSIFICATION_STYLES[key]
    return (
      <button
        type="button"
        disabled={total === 0}
        onClick={() => onFind(color, key)}
        aria-label={`${total} ${label} by ${color === 'w' ? 'White' : 'Black'}${total ? ', show on the board' : ''}`}
        className="min-h-9 w-full max-w-16 rounded-md text-sm font-bold tabular-nums transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none disabled:text-muted-foreground/60 disabled:hover:bg-transparent"
        style={total > 0 ? { color: `color-mix(in srgb, ${tone} 78%, var(--foreground))` } : undefined}
      >
        {total}
      </button>
    )
  }

  return (
    <div className="px-4 py-4">
      <ul>
        <Row
          label={<span className="sr-only">Players</span>}
          white={<span className="max-w-full truncate text-sm font-medium">{model.white.name}</span>}
          black={<span className="max-w-full truncate text-sm font-medium">{model.black.name}</span>}
        />
        <Row
          label={
            <span>
              Accuracy
              <span className="block text-xs text-muted-foreground">{fromChessCom ? 'from Chess.com' : 'our estimate'}</span>
            </span>
          }
          white={<ScoreBox side="white">{white.accuracy?.toFixed(1) ?? '–'}</ScoreBox>}
          black={<ScoreBox side="black">{black.accuracy?.toFixed(1) ?? '–'}</ScoreBox>}
        />
      </ul>

      <ul className="mt-2 border-t border-border/70 pt-2">
        {ROWS.map((key) => (
          <Row
            key={key}
            label={
              <>
                <ClassificationBadge classification={key} />
                <span className="truncate">{CLASSIFICATION_STYLES[key].label}</span>
              </>
            }
            white={count('w', white, key)}
            black={count('b', black, key)}
          />
        ))}
      </ul>

      <ul className="mt-2 border-t border-border/70 pt-2">
        {white.estimatedRating !== null || black.estimatedRating !== null ? (
          <Row
            label="Game rating (est.)"
            white={<ScoreBox side="white">{white.estimatedRating ?? '–'}</ScoreBox>}
            black={<ScoreBox side="black">{black.estimatedRating ?? '–'}</ScoreBox>}
          />
        ) : null}
        {PHASE_ORDER.map((phase) => (
          <Row
            key={phase}
            label={PHASE_LABELS[phase]}
            white={<PhaseGrade grade={white.phases[phase]} />}
            black={<PhaseGrade grade={black.phases[phase]} />}
          />
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
        <span className="text-xs text-muted-foreground">{ANALYSIS_PRESETS[analysis.presetKey].blurb}</span>
        <PresetSwitcher value={analysis.presetKey} onChange={onPresetChange} />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Grades use Chess.com’s published cutoffs.{' '}
        {fromChessCom
          ? 'The accuracy is Chess.com’s own number for this game. The game rating is our estimate, because its formula is private.'
          : 'We found no accuracy published by Chess.com for this game, so this one is our estimate. It usually lands within about 2 points of Chess.com’s. The game rating is a rougher estimate.'}
      </p>
    </div>
  )
}
