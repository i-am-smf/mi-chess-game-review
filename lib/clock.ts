import type { GamePayload } from './game-types'

/** The time each player starts with, in seconds, or the time per move in a daily game. */
function startingTime(timeControl: string | undefined): number | null {
  const match = /^(?:1\/)?(\d+)(?:\+\d+)?$/.exec(timeControl ?? '')
  return match ? Number(match[1]) : null
}

/** Seconds left for a player once `ply` moves have been played, or null when the game doesn't say. */
export function timeLeft(
  { clocks, headers, moves }: Pick<GamePayload, 'clocks' | 'headers' | 'moves'>,
  color: 'white' | 'black',
  ply: number,
): number | null {
  if (!clocks || clocks.length !== moves.length) return null
  // White makes the odd plies and Black the even ones.
  const ownLastPly = ply % 2 === (color === 'white' ? 1 : 0) ? ply : ply - 1
  return ownLastPly > 0 ? clocks[ownLastPly - 1] : startingTime(headers.TimeControl)
}

/** Shows 9:05, 1:02:09 or 2d 4h, with tenths in the last 20 seconds. */
export function formatClock(seconds: number): string {
  if (seconds < 20) return `0:${(Math.floor(seconds * 10 + 1e-6) / 10).toFixed(1).padStart(4, '0')}`
  const whole = Math.floor(seconds)
  const hours = Math.floor(whole / 3600)
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`
  const minutes = Math.floor(whole / 60) % 60
  const rest = String(whole % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}
