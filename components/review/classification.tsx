import type { CSSProperties, ReactNode } from 'react'

import type { Classification } from '@/lib/review'
import { cn } from '@/lib/utils'

export type ClassificationStyle = {
  label: string
  /** Fixed rather than themed, so a grade looks the same under every site theme. */
  color: string
  icon: ReactNode
}

const glyph = (text: string) => (
  <text
    x="12"
    y="12.5"
    textAnchor="middle"
    dominantBaseline="central"
    fontSize={text.length > 1 ? 13 : 15}
    fontWeight="800"
    letterSpacing="-0.6"
    fontFamily="var(--font-grotesk), system-ui, sans-serif"
    fill="#fff"
  >
    {text}
  </text>
)

const stroke = {
  fill: 'none',
  stroke: '#fff',
  strokeWidth: 2.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const CLASSIFICATION_STYLES: Record<Classification, ClassificationStyle> = {
  brilliant: { label: 'Brilliant', color: '#1baca6', icon: glyph('!!') },
  great: { label: 'Great', color: '#4f86c6', icon: glyph('!') },
  best: {
    label: 'Best',
    color: '#6fa53c',
    icon: <path fill="#fff" d="m12 4.6 2.2 4.7 5.1.6-3.8 3.5 1 5.1L12 16l-4.5 2.5 1-5.1-3.8-3.5 5.1-.6z" />,
  },
  excellent: {
    label: 'Excellent',
    color: '#7fae4f',
    icon: (
      <path
        fill="#fff"
        d="M6 11h2.4v7H6zm3.4 6.6V11l3-5.4c1.3 0 2 .9 1.8 2.1L13.8 10h3.3c1 0 1.6.8 1.4 1.7l-1.2 5c-.2.8-.8 1.3-1.6 1.3h-4.3c-.7 0-1.4-.2-2-.4z"
      />
    ),
  },
  good: { label: 'Good', color: '#7c9a6a', icon: <path {...stroke} d="m7 12.5 3.4 3.4L17 8.8" /> },
  book: {
    label: 'Book',
    color: '#a88865',
    icon: (
      <path
        fill="#fff"
        d="M5 7.2c2.3-.8 4.5-.6 6.4.7v9.6c-1.9-1.2-4.1-1.4-6.4-.7zm14 0c-2.3-.8-4.5-.6-6.4.7v9.6c1.9-1.2 4.1-1.4 6.4-.7z"
      />
    ),
  },
  forced: { label: 'Forced', color: '#7d8790', icon: <path {...stroke} d="M6.5 12h10.5m-4-4.2 4.2 4.2-4.2 4.2" /> },
  tricky: {
    label: 'Tricky',
    color: '#9a6fc9',
    icon: <path fill="#fff" d="M13.6 4.8 6.8 13h4.3l-.9 6.2L17.2 11h-4.4z" />,
  },
  inaccuracy: { label: 'Inaccuracy', color: '#d9a520', icon: glyph('?!') },
  mistake: { label: 'Mistake', color: '#e0822f', icon: glyph('?') },
  miss: { label: 'Miss', color: '#ea6a5e', icon: <path {...stroke} d="m8 8 8 8m0-8-8 8" /> },
  blunder: { label: 'Blunder', color: '#d13a2c', icon: glyph('??') },
}

export function ClassificationBadge({
  classification,
  className,
  style,
}: {
  classification: Classification
  className?: string
  style?: CSSProperties
}) {
  const { color, icon } = CLASSIFICATION_STYLES[classification]
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-5 shrink-0', className)} style={style}>
      <circle cx="12" cy="12" r="12" fill={color} />
      {icon}
    </svg>
  )
}
