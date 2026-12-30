export const OG_IMAGE_SQUARE = {
  url: '/og/og-1x1.png',
  width: 1254,
  height: 1254,
  alt: 'Mi-Chess Review — Stockfish game review for Chess.com links',
  type: 'image/png',
} as const

export const OG_IMAGE_LANDSCAPE = {
  url: '/og/og-16x9.png',
  width: 1672,
  height: 941,
  alt: 'Mi-Chess Review — Stockfish game review for Chess.com links',
  type: 'image/png',
} as const

export type OgImage = typeof OG_IMAGE_SQUARE | typeof OG_IMAGE_LANDSCAPE

/** Chat and social apps that crop or prefer a square preview. */
const SQUARE_PREVIEW_AGENTS = [
  /whatsapp/i,
  /instagram/i,
  /pinterest/i,
  /snapchat/i,
  /viber/i,
  /\bline\//i,
  /kakaotalk/i,
  /micromessenger/i,
  /facebook.*whatsapp/i,
]

export function prefersSquareOgImage(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false
  return SQUARE_PREVIEW_AGENTS.some((pattern) => pattern.test(userAgent))
}

export function getOgImageForUserAgent(userAgent: string | null | undefined): OgImage {
  return prefersSquareOgImage(userAgent) ? OG_IMAGE_SQUARE : OG_IMAGE_LANDSCAPE
}

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '')
  if (explicit) return explicit

  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (production) return `https://${production.replace(/\/$/, '')}`

  const vercel = process.env.VERCEL_URL
  if (vercel) return `https://${vercel.replace(/\/$/, '')}`

  return 'http://localhost:3000'
}
