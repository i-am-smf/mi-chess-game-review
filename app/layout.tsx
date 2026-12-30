import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Space_Grotesk } from 'next/font/google'
import { headers } from 'next/headers'

import { ThemeProvider } from '@/components/theme-provider'
import { getOgImageForUserAgent, getSiteUrl } from '@/lib/og-image'
import { THEME_INIT_SCRIPT } from '@/lib/theme-runtime'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' })
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-grotesk', display: 'swap' })

const siteName = 'Mi-Chess Review'
const siteDescription =
  'Paste a Chess.com game link and get a move-by-move Stockfish review: accuracy scores, blunders, best moves and an evaluation graph. The engine runs locally in your browser.'

export async function generateMetadata(): Promise<Metadata> {
  const userAgent = (await headers()).get('user-agent')
  const ogImage = getOgImageForUserAgent(userAgent)
  const twitterCard = ogImage.width === ogImage.height ? 'summary' : 'summary_large_image'

  return {
    metadataBase: new URL(getSiteUrl()),
    title: {
      default: 'Mi-Chess Review — Stockfish game review for Chess.com links',
      template: '%s · Mi-Chess Review',
    },
    description: siteDescription,
    applicationName: siteName,
    generator: 'v0.app',
    manifest: '/favicon/site.webmanifest',
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/favicon/favicon.ico', sizes: '48x48' },
        { url: '/favicon/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      ],
      apple: [{ url: '/favicon/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    openGraph: {
      type: 'website',
      siteName,
      title: 'Mi-Chess Review — Stockfish game review for Chess.com links',
      description: siteDescription,
      images: [ogImage],
    },
    twitter: {
      card: twitterCard,
      title: 'Mi-Chess Review — Stockfish game review for Chess.com links',
      description: siteDescription,
      images: [ogImage.url],
    },
  }
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0f1210',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${spaceGrotesk.variable} bg-background`} suppressHydrationWarning>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeProvider>{children}</ThemeProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
