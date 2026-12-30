import { positionKey } from './position-key'

export type Opening = { eco: string; name: string }

export type OpeningBook = {
  /** True when the position is part of known opening theory. */
  has: (fen: string) => boolean
  nameOf: (fen: string) => Opening | null
}

/** The book is about 100 KB compressed, so it only loads once a review starts. */
export async function loadOpeningBook(): Promise<OpeningBook> {
  const { default: data } = await import('./openings-data.json')
  const names = new Map(Object.entries(data.names as Record<string, string>))
  const unnamed = new Set(data.unnamed as string[])

  return {
    has: (fen) => {
      const key = positionKey(fen)
      return names.has(key) || unnamed.has(key)
    },
    nameOf: (fen) => {
      const entry = names.get(positionKey(fen))
      if (!entry) return null
      const split = entry.indexOf('|')
      return { eco: entry.slice(0, split), name: entry.slice(split + 1) }
    },
  }
}
