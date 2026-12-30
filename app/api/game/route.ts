import { NextResponse } from 'next/server'

import { GameLoadError, loadChessComGame } from '@/lib/chesscom'
import { INVALID_LINK_MESSAGE, parseGameLink } from '@/lib/game-link'
import { loadLichessGame } from '@/lib/lichess'

export const runtime = 'nodejs'

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status })
}

export async function GET(request: Request) {
  const link = new URL(request.url).searchParams.get('url') ?? ''
  if (!link || link.length > 512) {
    return errorResponse('invalid_link', INVALID_LINK_MESSAGE, 400)
  }

  const parsed = parseGameLink(link)
  if (!parsed) {
    return errorResponse('invalid_link', INVALID_LINK_MESSAGE, 400)
  }

  try {
    const game = await (parsed.kind === 'lichess' ? loadLichessGame(parsed) : loadChessComGame(parsed))
    return NextResponse.json(game, {
      headers: {
        'Cache-Control': game.inProgress
          ? 'no-store'
          : 'public, s-maxage=600, stale-while-revalidate=3600',
      },
    })
  } catch (error) {
    if (error instanceof GameLoadError) {
      return errorResponse(error.code, error.message, error.status)
    }
    console.error('[api/game] unexpected error', error)
    return errorResponse('upstream_unavailable', 'Something went wrong while fetching that game. Try again in a moment.', 502)
  }
}
