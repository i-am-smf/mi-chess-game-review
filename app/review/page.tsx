import type { Metadata } from 'next'

import { ReviewWorkspace } from '@/components/review/review-workspace'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = {
  title: 'Game review',
  description:
    'A move-by-move Stockfish review of your chess game: accuracy, brilliant moves, blunders and best lines.',
}

export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string | string[]; saved?: string | string[] }>
}) {
  const params = await searchParams
  const url = typeof params.url === 'string' ? params.url.slice(0, 512) : ''
  const savedId = typeof params.saved === 'string' ? params.saved : ''

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <ReviewWorkspace key={savedId || url} initialUrl={url} savedId={savedId} />
      </main>
    </div>
  )
}
