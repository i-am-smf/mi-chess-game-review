'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard, defaultPieces } from 'react-chessboard'

import type { BoardTheme } from '@/lib/board-themes'
import type { Classification } from '@/lib/review'

import { ClassificationBadge, CLASSIFICATION_STYLES } from './classification'

type ReviewBoardProps = {
  id: string
  fen: string
  orientation: 'white' | 'black'
  theme: BoardTheme
  lastMove?: { from: string; to: string; classification?: Classification } | null
  arrow?: { from: string; to: string } | null
  hintSquare?: string | null
  /** When set, the side to move can move its pieces; returns whether the move was accepted. */
  onMove?: (from: string, to: string) => boolean
  /** When set, asks what a promoting pawn should become. */
  promotion?: { onPick: (piece: PromotionPiece) => void; onCancel: () => void } | null
}

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'
const PROMOTIONS: Array<[PromotionPiece, string]> = [['q', 'queen'], ['r', 'rook'], ['b', 'bishop'], ['n', 'knight']]

function badgePosition(square: string, orientation: 'white' | 'black'): CSSProperties {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const column = orientation === 'white' ? file : 7 - file
  const row = orientation === 'white' ? 7 - rank : rank
  return { left: `${(column + 1) * 12.5}%`, top: `${row * 12.5}%` }
}

export function ReviewBoard({ id, fen, orientation, theme, lastMove, arrow, hintSquare, onMove, promotion }: ReviewBoardProps) {
  // A selection only means something in the position it was made in.
  const [selection, setSelection] = useState<{ fen: string; square: string } | null>(null)
  const selected = onMove && selection?.fen === fen ? selection.square : null
  const targets = useMemo(
    () => (selected ? new Chess(fen).moves({ square: selected as Square, verbose: true }) : []),
    [fen, selected],
  )
  const color = lastMove?.classification ? CLASSIFICATION_STYLES[lastMove.classification].color : '#e8c34a'
  const sideToMove = fen.split(' ')[1]

  const squareStyles: Record<string, CSSProperties> = {}
  if (lastMove) {
    squareStyles[lastMove.from] = { backgroundColor: `color-mix(in srgb, ${color} 42%, transparent)` }
    squareStyles[lastMove.to] = { backgroundColor: `color-mix(in srgb, ${color} 62%, transparent)` }
  }
  for (const target of targets) {
    squareStyles[target.to] = {
      ...squareStyles[target.to],
      backgroundImage: target.captured
        ? 'radial-gradient(circle, transparent 58%, rgb(20 20 20 / 0.32) 60%)'
        : 'radial-gradient(circle, rgb(20 20 20 / 0.32) 17%, transparent 19%)',
    }
  }
  for (const square of [hintSquare, selected]) {
    if (square) squareStyles[square] = { boxShadow: 'inset 0 0 0 4px rgb(255 214 92 / 0.9)' }
  }

  return (
    <div
      className="rounded-2xl p-2 shadow-2xl shadow-black/50 sm:p-3"
      style={{
        background: `linear-gradient(145deg, ${theme.frame[0]}, ${theme.frame[1]})`,
        boxShadow:
          'inset 0 1px 0 rgb(255 255 255 / 0.22), inset 0 -2px 6px rgb(0 0 0 / 0.35), 0 24px 48px -18px rgb(0 0 0 / 0.65)',
      }}
    >
      <div className="relative">
        <div className="overflow-hidden rounded-md ring-1 ring-black/40">
          <Chessboard
            options={{
              id,
              position: fen,
              boardOrientation: orientation,
              allowDragging: Boolean(onMove),
              canDragPiece: ({ piece }) => piece.pieceType[0] === sideToMove,
              onPieceDrop: ({ sourceSquare, targetSquare }) => {
                setSelection(null)
                return Boolean(targetSquare && onMove?.(sourceSquare, targetSquare))
              },
              onSquareClick: ({ piece, square }) => {
                if (!onMove) return
                if (piece?.pieceType[0] === sideToMove) setSelection(square === selected ? null : { fen, square })
                else if (selected) {
                  onMove(selected, square)
                  setSelection(null)
                }
              },
              allowDrawingArrows: false,
              showNotation: true,
              animationDurationInMs: 220,
              darkSquareStyle: {
                backgroundColor: theme.dark,
                backgroundImage: 'linear-gradient(135deg, rgb(255 255 255 / 0.09), rgb(0 0 0 / 0.07))',
              },
              lightSquareStyle: {
                backgroundColor: theme.light,
                backgroundImage: 'linear-gradient(135deg, rgb(255 255 255 / 0.28), rgb(0 0 0 / 0.035))',
              },
              darkSquareNotationStyle: { color: theme.light, fontWeight: 700, fontSize: 'clamp(9px, 1.4vw, 13px)' },
              lightSquareNotationStyle: { color: theme.dark, fontWeight: 700, fontSize: 'clamp(9px, 1.4vw, 13px)' },
              squareStyles,
              arrows: arrow ? [{ startSquare: arrow.from, endSquare: arrow.to, color: '#5f9e2f' }] : [],
            }}
          />
        </div>
        {promotion ? (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center rounded-md bg-black/45"
            onClick={promotion.onCancel}
          >
            <div
              role="dialog"
              aria-label="Choose what the pawn becomes"
              className="flex gap-1 rounded-xl border border-border bg-surface p-2 shadow-xl"
              onClick={(event) => event.stopPropagation()}
            >
              {PROMOTIONS.map(([piece, name]) => (
                <button
                  key={piece}
                  type="button"
                  autoFocus={piece === 'q'}
                  aria-label={`Promote to ${name}`}
                  title={`Promote to ${name}`}
                  onClick={() => promotion.onPick(piece)}
                  className="size-14 rounded-lg bg-surface-2 p-1 transition-colors hover:bg-brass/25 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none sm:size-16"
                >
                  {defaultPieces[`${sideToMove}${piece.toUpperCase()}`]()}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {lastMove?.classification ? (
          <span
            key={`${lastMove.to}-${lastMove.classification}-${fen}`}
            className="pointer-events-none absolute z-10 w-[5.6%] -translate-x-[62%] -translate-y-[38%] animate-in duration-200 zoom-in-50 fade-in"
            style={badgePosition(lastMove.to, orientation)}
          >
            <ClassificationBadge
              classification={lastMove.classification}
              className="size-full drop-shadow-[0_2px_3px_rgb(0_0_0/0.45)]"
            />
          </span>
        ) : null}
      </div>
    </div>
  )
}
