import type { GamePayload } from './game-types'

const LOOKUP_TIMEOUT_MS = 4000

type ArchivedGame = { url?: string; accuracies?: { white?: number; black?: number } }

/** The monthly archives a game can be filed under. Chess.com files it by the month it ended. */
export function archiveMonths(headers: Record<string, string>): string[] {
  const months = new Set<string>()
  for (const date of [headers.EndDate, headers.Date]) {
    const match = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(date ?? '')
    if (!match) continue
    const [year, month, day] = match.slice(1).map(Number)
    const add = (y: number, m: number) => months.add(`${y}/${String(m).padStart(2, '0')}`)
    add(year, month)
    // A game started on the last evening of a month can end in the next one.
    if (day >= 28) add(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1)
  }
  return [...months]
}

/**
 * The accuracy Chess.com itself gave a game, from its public archive. It is only
 * there once someone has reviewed the game on Chess.com, and a review can do
 * without it, so any trouble simply counts as not found.
 */
export async function findPublishedAccuracy(
  id: string,
  headers: Record<string, string>,
): Promise<GamePayload['publishedAccuracy']> {
  if (!headers.White) return undefined
  const signal = AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  const player = encodeURIComponent(headers.White.toLowerCase())
  try {
    for (const month of archiveMonths(headers)) {
      const response = await fetch(`https://api.chess.com/pub/player/${player}/games/${month}`, {
        cache: 'no-store',
        signal,
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) continue
      const { games = [] } = (await response.json()) as { games?: ArchivedGame[] }
      const game = games.find(({ url }) => url?.endsWith(`/${id}`))
      if (!game) continue
      const { white, black } = game.accuracies ?? {}
      return typeof white === 'number' && typeof black === 'number' ? { white, black } : undefined
    }
  } catch {
    // Too slow or unreachable.
  }
  return undefined
}
