import type { Classification } from '@/lib/review'

export type ClassificationStyle = {
  label: string
  mark: string
  text: string
  chip: string
  dot: string
}

export const CLASSIFICATION_STYLES: Record<Classification, ClassificationStyle> = {
  best: {
    label: 'Best',
    mark: '▲',
    text: 'text-best',
    chip: 'border-best/25 bg-best/15 text-best',
    dot: 'bg-best',
  },
  excellent: {
    label: 'Excellent',
    mark: '!',
    text: 'text-excellent',
    chip: 'border-excellent/25 bg-excellent/15 text-excellent',
    dot: 'bg-excellent',
  },
  good: {
    label: 'Good',
    mark: '✓',
    text: 'text-good',
    chip: 'border-good/25 bg-good/15 text-good',
    dot: 'bg-good',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    mark: '?!',
    text: 'text-inaccuracy',
    chip: 'border-inaccuracy/25 bg-inaccuracy/15 text-inaccuracy',
    dot: 'bg-inaccuracy',
  },
  mistake: {
    label: 'Mistake',
    mark: '?',
    text: 'text-mistake',
    chip: 'border-mistake/25 bg-mistake/15 text-mistake',
    dot: 'bg-mistake',
  },
  blunder: {
    label: 'Blunder',
    mark: '??',
    text: 'text-blunder',
    chip: 'border-blunder/25 bg-blunder/15 text-blunder',
    dot: 'bg-blunder',
  },
}
