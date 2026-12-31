'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { StockfishEngine } from '@/lib/engine'
import type { GameModel } from '@/lib/game-model'
import { loadOpeningBook, type OpeningBook } from '@/lib/openings'
import { ANALYSIS_PRESETS, evaluatePosition, type EvaluatedPosition, type GameAnalysis } from '@/lib/review'
import { lineFens, reviewLine, type TriedLine } from '@/lib/tried-line'

/**
 * Evaluates and grades the moves of a tried line, at the same depth as the
 * review. Results live only in memory: the saved review never changes.
 */
export function useTriedLine(line: TriedLine | null, model: GameModel, analysis: GameAnalysis) {
  const engineRef = useRef<StockfishEngine | null>(null)
  const [evaluated, setEvaluated] = useState<ReadonlyMap<string, EvaluatedPosition>>(new Map())
  // Undefined until loaded; null when it couldn't be, which grades openings like any other move.
  const [book, setBook] = useState<OpeningBook | null | undefined>(undefined)
  const [searching, setSearching] = useState(false)
  const [failed, setFailed] = useState(false)

  const gamePositions = useMemo(
    () => new Map(analysis.positions.map((position) => [position.fen, position])),
    [analysis],
  )
  const positionOf = useCallback(
    (fen: string) => gamePositions.get(fen) ?? evaluated.get(fen),
    [gamePositions, evaluated],
  )

  const active = line !== null
  useEffect(() => {
    if (!active) return
    let cancelled = false
    loadOpeningBook()
      .catch(() => null)
      .then((loaded) => {
        if (!cancelled) setBook(loaded)
      })
    return () => {
      cancelled = true
    }
  }, [active])

  // One search at a time, so a line that was dropped never holds up the next one for long.
  const missing = line ? lineFens(line, model).find((fen) => !positionOf(fen)) : undefined
  useEffect(() => {
    if (!missing || searching || failed) return
    const engine = (engineRef.current ??= new StockfishEngine())
    setSearching(true)
    evaluatePosition(missing, engine, ANALYSIS_PRESETS[analysis.presetKey])
      .then(
        (position) => {
          if (engineRef.current === engine) setEvaluated((known) => new Map(known).set(missing, position))
        },
        () => {
          if (engineRef.current !== engine) return
          engine.dispose()
          engineRef.current = null
          setFailed(true)
        },
      )
      .finally(() => setSearching(false))
  }, [missing, searching, failed, analysis.presetKey])

  useEffect(
    () => () => {
      engineRef.current?.dispose()
      engineRef.current = null
    },
    [],
  )

  const reviews = useMemo(
    () => (line && book !== undefined ? reviewLine(line, model, analysis, positionOf, book) : []),
    [line, model, analysis, positionOf, book],
  )

  return { reviews, positionOf, failed, retry: useCallback(() => setFailed(false), []) }
}
