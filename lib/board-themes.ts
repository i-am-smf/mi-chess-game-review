export type BoardTheme = {
  id: string
  label: string
  light: string
  dark: string
  /** The frame around the squares, from its lit edge to its shaded one. */
  frame: [string, string]
}

export const BOARD_THEMES: BoardTheme[] = [
  { id: 'walnut', label: 'Walnut', light: '#f1dcba', dark: '#b07d52', frame: ['#6b4427', '#38210f'] },
  { id: 'emerald', label: 'Emerald', light: '#eeeed5', dark: '#6f9553', frame: ['#46603a', '#22301c'] },
  { id: 'ocean', label: 'Ocean', light: '#e4ecf3', dark: '#6c93b8', frame: ['#3d5d7c', '#1b2c3e'] },
  { id: 'orchid', label: 'Orchid', light: '#f1e8f5', dark: '#9a7bb5', frame: ['#604a78', '#2d2139'] },
  { id: 'marble', label: 'Marble', light: '#ececea', dark: '#8d959c', frame: ['#565d64', '#24282c'] },
]

const STORAGE_KEY = 'mi-chess-board'

export function readBoardTheme(): BoardTheme {
  try {
    const id = localStorage.getItem(STORAGE_KEY)
    return BOARD_THEMES.find((theme) => theme.id === id) ?? BOARD_THEMES[0]
  } catch {
    return BOARD_THEMES[0]
  }
}

export function storeBoardTheme(theme: BoardTheme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme.id)
  } catch {
    // Private mode can block storage; the choice still holds until the page closes.
  }
}
