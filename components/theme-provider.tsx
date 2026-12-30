'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { applyTheme, persistTheme, readStoredTheme, resolveTheme } from '@/lib/theme-runtime'
import { DEFAULT_THEME_ID, THEMES, type ThemeDefinition } from '@/lib/themes'

type ThemeContextValue = {
  theme: ThemeDefinition
  themes: ThemeDefinition[]
  setThemeId: (id: string) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeDefinition>(() => resolveTheme(DEFAULT_THEME_ID))

  useEffect(() => {
    const stored = readStoredTheme()
    setTheme(stored)
    applyTheme(stored)
  }, [])

  const setThemeId = useCallback((id: string) => {
    const next = resolveTheme(id)
    setTheme(next)
    applyTheme(next)
    persistTheme(next)
  }, [])

  const value = useMemo(
    () => ({
      theme,
      themes: THEMES,
      setThemeId,
    }),
    [theme, setThemeId],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return context
}
