import type { Metadata } from 'next'

import { SavedGames } from '@/components/saved-games'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = {
  title: 'My games',
  description: 'Every game you have reviewed in this browser, ready to open again.',
}

export default function GamesPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <SavedGames />
      </main>
    </div>
  )
}
