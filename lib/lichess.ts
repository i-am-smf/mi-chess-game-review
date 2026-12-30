import { GameLoadError } from './chesscom'
import type { GamePayload, ParsedGameLink } from './game-types'
import { parseMovesText } from './pgn'

const REQUEST_TIMEOUT_MS = 9000

/** Loads a game through Lichess' public export API. */
export async function loadLichessGame(link: ParsedGameLink): Promise<GamePayload> {
  let response: Response
  try {
    response = await fetch(`https://lichess.org/game/export/${link.id}?evals=false&clocks=false&opening=true`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { Accept: 'application/x-chess-pgn' },
    })
  } catch {
    throw new GameLoadError('upstream_unavailable', 'Lichess didn’t answer just now. Try again in a moment, or paste the game’s moves instead.', 502)
  }
  if (response.status === 404) {
    throw new GameLoadError('not_found', 'We couldn’t find that game on Lichess.', 404)
  }
  if (!response.ok) {
    throw new GameLoadError('upstream_unavailable', 'Lichess didn’t hand that game over just now. Try again in a moment, or paste the game’s moves instead.', 502)
  }

  const parsed = parseMovesText(await response.text())
  if (!parsed.ok) throw new GameLoadError('unsupported_game', parsed.message, 422)
  const { game } = parsed
  return {
    ...game,
    id: link.id,
    kind: 'lichess',
    url: link.canonicalUrl,
    inProgress: !game.headers.Result || game.headers.Result === '*',
  }
}
