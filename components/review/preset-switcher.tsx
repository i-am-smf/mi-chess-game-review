'use client'

import { ANALYSIS_PRESETS, PRESET_ORDER, type AnalysisPresetKey } from '@/lib/review'
import { cn } from '@/lib/utils'

type PresetSwitcherProps = {
  value: AnalysisPresetKey
  onChange: (key: AnalysisPresetKey) => void
  disabled?: boolean
}

export function PresetSwitcher({ value, onChange, disabled = false }: PresetSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Analysis depth"
      className="inline-flex rounded-lg border border-border bg-background p-0.5"
    >
      {PRESET_ORDER.map((key) => {
        const preset = ANALYSIS_PRESETS[key]
        const active = key === value
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            title={preset.blurb}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={cn(
              'min-h-11 rounded-md px-3 py-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 sm:min-h-9 sm:px-2.5 sm:py-1',
              active
                ? 'bg-brass text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {preset.label}
          </button>
        )
      })}
    </div>
  )
}
