'use client'

import { useRef } from 'react'

import {
  KEY_CLASSIFICATIONS,
  type EvaluatedPosition,
  type MoveReview,
} from '@/lib/review'
import { winPercentForWhite, type EvalView } from '@/lib/win-chance'

import { CLASSIFICATION_STYLES } from './classification'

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
  const bottom = VIEW_H - PAD_Y / 2
  const areaPath = `${linePath} L${last.x.toFixed(1)} ${bottom} L${first.x.toFixed(1)} ${bottom} Z`
  const markers = moves.filter((move) => KEY_CLASSIFICATIONS.has(move.classification))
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
      <h2 id="evaluation-heading" className="sr-only">
        Evaluation graph
      </h2>
      <div className="p-2.5">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          aria-hidden="true"
          className="h-auto w-full rounded-lg bg-[#2b2823] cursor-pointer touch-none select-none"
          onPointerDown={handlePointer}
          onPointerMove={handlePointerMove}
        >
          <path d={areaPath} fill="#f1ede4" />
          <line
            x1={PAD_X}
            x2={VIEW_W - PAD_X}
            y1={MID_Y}
            y2={MID_Y}
            stroke="#8b857a"
            strokeDasharray="4 6"
          />
          {markers.map((move) => {
            const point = points[move.ply]
            if (!point) return null
            return (
              <circle
                key={move.ply}
                cx={point.x}
                cy={point.y}
                r={4.5}
                fill={CLASSIFICATION_STYLES[move.classification].color}
                stroke="#fff"
                strokeWidth={1}
              />
            )
          })}
          <line
            x1={active.x}
            x2={active.x}
            y1={4}
            y2={VIEW_H - 4}
            stroke="var(--color-brass)"
            strokeWidth={1.5}
          />
          <circle
            cx={active.x}
            cy={active.y}
            r={5.5}
            fill="var(--color-brass)"
            stroke="#fff"
            strokeWidth={2.5}
          />
        </svg>
        <p className="sr-only">
          The graph plots the engine evaluation after every move. Use the move list to step through
          positions.
        </p>
      </div>
    </section>
  )
}
