'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { AirplaneIcon } from '@/components/ui/airplane'
import { useTheme } from '@/components/theme-provider'
import { cn } from '@/lib/utils'

export function ThemeSwitcher() {
  const { theme, themes, setThemeId } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const panelId = useId()
  const searchId = useId()
  const searchRef = useRef<HTMLInputElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return themes
    return themes.filter(
      (item) => item.label.includes(needle) || item.id.includes(needle.replaceAll(' ', '_')),
    )
  }, [query, themes])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const frame = window.requestAnimationFrame(() => searchRef.current?.focus())

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previous
      window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
      >
        <span
          className="size-3.5 shrink-0 rounded-full border border-border"
          style={{ backgroundColor: theme.main }}
          aria-hidden="true"
        />
        <span className="hidden max-w-28 truncate sm:inline">{theme.label}</span>
        <span className="sr-only">Theme: {theme.label}</span>
        <AirplaneIcon className="size-4 text-brass" aria-hidden="true" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close theme switcher"
            className="absolute inset-0 bg-black/55"
            onClick={() => setOpen(false)}
          />
          <div
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${panelId}-title`}
            className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-2xl border border-border bg-surface shadow-2xl shadow-black/40 sm:inset-x-auto sm:top-16 sm:right-4 sm:bottom-auto sm:max-h-[min(36rem,calc(100dvh-5.5rem))] sm:w-[min(42rem,calc(100vw-2rem))] sm:rounded-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
              <div>
                <h2 id={`${panelId}-title`} className="font-display text-base font-semibold">
                  Theme
                </h2>
                <p className="text-xs text-muted-foreground">Saved on this device for the next visit.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-background text-sm font-medium focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none"
              >
                Close
              </button>
            </div>

            <div className="px-4 pt-3">
              <label htmlFor={searchId} className="sr-only">
                Search themes
              </label>
              <input
                ref={searchRef}
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search themes"
                className="h-12 w-full rounded-xl border border-border bg-background px-3 text-base text-foreground outline-none placeholder:text-muted-foreground/70 focus:border-brass/70 focus:ring-2 focus:ring-brass/25"
              />
            </div>

            <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No themes match that search.</p>
              ) : (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {filtered.map((item) => {
                    const active = item.id === theme.id
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setThemeId(item.id)
                            setOpen(false)
                            buttonRef.current?.focus()
                          }}
                          className={cn(
                            'flex min-h-11 w-full items-center justify-center rounded-lg px-2 py-2 text-center text-sm font-medium transition-transform focus-visible:ring-2 focus-visible:ring-brass/60 focus-visible:outline-none',
                            active ? 'ring-2 ring-brass ring-offset-2 ring-offset-surface' : 'hover:brightness-110',
                          )}
                          style={{ backgroundColor: item.bg, color: item.main }}
                        >
                          {item.label}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
