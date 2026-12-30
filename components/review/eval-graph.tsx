'use client'

import { useRef } from 'react'

import {
  winPercentForWhite,
  type EvaluatedPosition,
  type EvalView,
  type MoveReview,
} from '@/lib/review'

const VIEW_W = 600
const VIEW_H = 156
const PAD_X = 8
const PAD_Y = 14
const MID_Y = PAD_Y + (VIEW_H - PAD_Y * 2) / 2

type EvalGraphProps = {
  positions: EvaluatedPosition[]
  moves: MoveReview[]
  currentPly: number
  onSelectPly: (ply: number) => void
}

function pointY(ev: EvalView): number {
  return PAD_Y + (1 - winPercentForWhite(ev) / 100) * (VIEW_H - PAD_Y * 2)
}

export function EvalGraph({ positions, moves, currentPly, onSelectPly }: EvalGraphProps) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const maxPly = Math.max(1, positions.length - 1)
  const xFor = (ply: number) => PAD_X + (ply / maxPly) * (VIEW_W - PAD_X * 2)
  const points = positions.map((position, ply) => ({
    ply,
    x: xFor(ply),
    y: pointY(position.eval),
  }))
  const first = points[0]
  const last = points[points.length - 1]
  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ')
  const areaPath = `${linePath} L${last.x.toFixed(1)} ${MID_Y} L${first.x.toFixed(1)} ${MID_Y} Z`
  const markers = moves.filter(
    (move) => move.classification === 'blunder' || move.classification === 'mistake',
  )
  const active = points[Math.min(points.length - 1, Math.max(0, currentPly))]

  const handlePointer = (event: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    if (!rect.width) return
    const x = ((event.clientX - rect.left) / rect.width) * VIEW_W
    const ratio = Math.min(1, Math.max(0, (x - PAD_X) / (VIEW_W - PAD_X * 2)))
    onSelectPly(Math.round(ratio * maxPly))
  }

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.buttons === 0 && event.pointerType !== 'touch') return
    handlePointer(event)
  }

  return (
    <section
      aria-labelledby="evaluation-heading"
      className="rounded-xl border border-border bg-surface"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
        <h2
          id="evaluation-heading"
          className="font-display text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase"
        >
          Evaluation
        </h2>
        <p className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-blunder" aria-hidden="true" />
            Blunder
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-mistake" aria-hidden="true" />
            Mistake
          </span>
        </p>
      </header>

      <div className="px-3 pt-4 pb-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          aria-hidden="true"
          className="h-auto min-h-28 w-full cursor-pointer touch-none select-none"
          onPointerDown={handlePointer}
          onPointerMove={handlePointerMove}
        >
          <line
            x1={PAD_X}
            x2={VIEW_W - PAD_X}
            y1={MID_Y}
            y2={MID_Y}
            stroke="var(--color-border)"
            strokeDasharray="4 6"
          />
          <path d={areaPath} fill="var(--color-brass)" fillOpacity={0.14} />
          <path
            d={linePath}
            fill="none"
            stroke="var(--color-brass)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {markers.map((move) => {
            const point = points[move.ply]
            if (!point) return null
            return (
              <circle
                key={move.ply}
                cx={point.x}
                cy={point.y}
                r={4}
                fill={move.classification === 'blunder' ? 'var(--color-blunder)' : 'var(--color-mistake)'}
              />
            )
          })}
          <line
            x1={active.x}
            x2={active.x}
            y1={4}
            y2={VIEW_H - 4}
            stroke="var(--color-foreground)"
            strokeOpacity={0.25}
            strokeWidth={1.5}
          />
          <circle
            cx={active.x}
            cy={active.y}
            r={5.5}
            fill="var(--color-foreground)"
            stroke="var(--color-background)"
            strokeWidth={2.5}
          />
        </svg>
        <p className="sr-only">
          The graph plots the engine evaluation after every move. Use the move list to step through
          positions.
        </p>
        <div className="mt-1 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
          <span>Move 1</span>
          <span>White better above the line · tap to jump</span>
          <span>Move {Math.ceil(maxPly / 2)}</span>
        </div>
      </div>
    </section>
  )
}
