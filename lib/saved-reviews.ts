import type { GameModel } from './game-model'
import type { GamePayload } from './game-types'
import type { AnalysisPresetKey, GameAnalysis } from './review'

// Finished reviews, kept in this browser's IndexedDB. Everything outside this file goes
// through the async functions at the bottom, so the storage behind them can be replaced.

/** Raise this when GameAnalysis changes shape; older reviews are then analyzed again when opened. */
const ANALYSIS_FORMAT = 1

/** What the list of games shows. Stored apart from the reviews so listing stays fast. */
export type ReviewSummary = {
  id: string
  /** When the review finished, in milliseconds since 1970. */
  reviewedAt: number
  presetKey: AnalysisPresetKey
  white: { name: string; rating: number | null; accuracy: number | null }
  black: { name: string; rating: number | null; accuracy: number | null }
  resultTag: string
  dateLabel: string | null
  timeControlLabel: string
  openingName: string | null
  moveCount: number
}

type ReviewRecord = {
  id: string
  format: number
  payload: GamePayload
  analysis: GameAnalysis
}

export type SavedReview = {
  payload: GamePayload
  /** Null when the review was saved in a format this version can't show. */
  analysis: GameAnalysis | null
}

/** Everything stored for one game, so that a removal can be undone. */
export type RemovedReview = { summary: ReviewSummary; record: ReviewRecord }

/** A short, stable fingerprint (cyrb53) for games that have no id of their own. */
function fingerprint(text: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/** The same game always gets the same id, so reviewing it again updates its entry. */
export function reviewIdFor(payload: GamePayload): string {
  if (payload.kind !== 'pasted') return `${payload.kind}-${payload.id}`
  const { White = '', Black = '', Date: date = '' } = payload.headers
  return `pasted-${fingerprint(JSON.stringify([White, Black, date, payload.moves]))}`
}

export function summarizeReview(model: GameModel, analysis: GameAnalysis, reviewedAt: number): ReviewSummary {
  return {
    id: reviewIdFor(model.payload),
    reviewedAt,
    presetKey: analysis.presetKey,
    white: { ...model.white, accuracy: analysis.white.accuracy },
    black: { ...model.black, accuracy: analysis.black.accuracy },
    resultTag: model.payload.inProgress ? '*' : model.resultTag,
    dateLabel: model.dateLabel,
    timeControlLabel: model.timeControlLabel,
    openingName: model.openingName ?? analysis.opening?.name ?? null,
    moveCount: Math.ceil(model.moves.length / 2),
  }
}

export function matchesSearch(summary: ReviewSummary, query: string): boolean {
  const text = [summary.white.name, summary.black.name, summary.openingName, summary.dateLabel].join(' ').toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

const DB_NAME = 'mi-chess-reviews'
const SUMMARIES = 'summaries'
const REVIEWS = 'reviews'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(SUMMARIES, { keyPath: 'id' })
      request.result.createObjectStore(REVIEWS, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Runs one transaction over both stores and resolves once it is safely committed. */
async function transact<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => () => T): Promise<T> {
  const db = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction([SUMMARIES, REVIEWS], mode)
      const result = work(tx)
      tx.oncomplete = () => resolve(result())
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

function put({ summary, record }: RemovedReview): Promise<void> {
  return transact('readwrite', (tx) => {
    tx.objectStore(SUMMARIES).put(summary)
    tx.objectStore(REVIEWS).put(record)
    return () => undefined
  })
}

export async function saveReview(model: GameModel, analysis: GameAnalysis, reviewedAt = Date.now()): Promise<void> {
  const summary = summarizeReview(model, analysis, reviewedAt)
  await put({ summary, record: { id: summary.id, format: ANALYSIS_FORMAT, payload: model.payload, analysis } })
  // Asks the browser not to clear the reviews when the device runs low on space.
  navigator.storage?.persist?.().catch(() => undefined)
}

/** Every saved game, most recently reviewed first. */
export async function listReviews(): Promise<ReviewSummary[]> {
  const summaries = await transact('readonly', (tx) => {
    const request = tx.objectStore(SUMMARIES).getAll() as IDBRequest<ReviewSummary[]>
    return () => request.result
  })
  return summaries.sort((a, b) => b.reviewedAt - a.reviewedAt)
}

export async function loadReview(id: string): Promise<SavedReview | null> {
  const record = await transact('readonly', (tx) => {
    const request = tx.objectStore(REVIEWS).get(id) as IDBRequest<ReviewRecord | undefined>
    return () => request.result
  })
  if (!record) return null
  return { payload: record.payload, analysis: record.format === ANALYSIS_FORMAT ? record.analysis : null }
}

/** Removes a game and hands back what was stored, for restoreReview. */
export function removeReview(id: string): Promise<RemovedReview | null> {
  return transact('readwrite', (tx) => {
    const summary = tx.objectStore(SUMMARIES).get(id) as IDBRequest<ReviewSummary | undefined>
    const record = tx.objectStore(REVIEWS).get(id) as IDBRequest<ReviewRecord | undefined>
    tx.objectStore(SUMMARIES).delete(id)
    tx.objectStore(REVIEWS).delete(id)
    return () => (summary.result && record.result ? { summary: summary.result, record: record.result } : null)
  })
}

export const restoreReview = put
