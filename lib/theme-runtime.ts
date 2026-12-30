import {
  DEFAULT_THEME_ID,
  MI_CHESS_THEME,
  THEME_MAP,
  THEME_STORAGE_KEY,
  type ThemeDefinition,
} from './themes'

export type StoredTheme = ThemeDefinition & {
  scheme: 'light' | 'dark'
  primaryForeground: string
}

function hexToRgb(hex: string): [number, number, number] | null {
  const raw = hex.replace('#', '')
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((part) => part + part)
          .join('')
      : raw
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

function channel(value: number): number {
  const scaled = value / 255
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex)
  if (!rgb) return 0
  const [r, g, b] = rgb
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrastRatio(a: string, b: string): number {
  const lighter = Math.max(relativeLuminance(a), relativeLuminance(b))
  const darker = Math.min(relativeLuminance(a), relativeLuminance(b))
  return (lighter + 0.05) / (darker + 0.05)
}

function readableOn(background: string, preferred: string, fallback: string): string {
  return contrastRatio(preferred, background) >= 3.2 ? preferred : fallback
}

export function resolveTheme(id: string | null | undefined): ThemeDefinition {
  if (id && THEME_MAP[id]) return THEME_MAP[id]
  return MI_CHESS_THEME
}

export function toStoredTheme(theme: ThemeDefinition): StoredTheme {
  const scheme = relativeLuminance(theme.bg) > 0.45 ? 'light' : 'dark'
  const primaryForeground =
    relativeLuminance(theme.main) > 0.45 ? '#14110c' : '#f7f4ee'
  return { ...theme, scheme, primaryForeground }
}

export function applyTheme(theme: ThemeDefinition) {
  if (typeof document === 'undefined') return
  const resolved = toStoredTheme(theme)
  const root = document.documentElement
  const muted = readableOn(resolved.bg, resolved.sub, resolved.text)

  root.dataset.theme = resolved.id
  root.style.colorScheme = resolved.scheme
  root.style.setProperty('--background', resolved.bg)
  root.style.setProperty('--foreground', resolved.text)
  root.style.setProperty('--surface', resolved.subAlt)
  root.style.setProperty(
    '--surface-2',
    `color-mix(in srgb, ${resolved.subAlt} 78%, ${resolved.text})`,
  )
  root.style.setProperty('--muted-foreground', muted)
  root.style.setProperty(
    '--border',
    `color-mix(in srgb, ${resolved.sub} 42%, ${resolved.bg})`,
  )
  root.style.setProperty('--brass', resolved.main)
  root.style.setProperty(
    '--brass-light',
    `color-mix(in srgb, ${resolved.main} 72%, white)`,
  )
  root.style.setProperty('--primary-foreground', resolved.primaryForeground)
  root.style.setProperty('--blunder', resolved.error)

  const themeColor = document.querySelector('meta[name="theme-color"]')
  if (themeColor) themeColor.setAttribute('content', resolved.bg)
}

export function persistTheme(theme: ThemeDefinition) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(toStoredTheme(theme)))
  } catch {
    // Private mode can block storage; the in-memory theme still applies.
  }
}

export function readStoredTheme(): ThemeDefinition {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (!raw) return resolveTheme(DEFAULT_THEME_ID)
    const parsed = JSON.parse(raw) as Partial<StoredTheme>
    if (parsed?.id && THEME_MAP[parsed.id]) return THEME_MAP[parsed.id]
  } catch {
    // Ignore malformed cache entries and fall back to the default theme.
  }
  return resolveTheme(DEFAULT_THEME_ID)
}

export const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(!raw)return;var t=JSON.parse(raw);if(!t||!t.bg||!t.main||!t.text)return;var r=document.documentElement;r.dataset.theme=t.id||'';r.style.colorScheme=t.scheme||'dark';r.style.setProperty('--background',t.bg);r.style.setProperty('--foreground',t.text);r.style.setProperty('--surface',t.subAlt||t.bg);r.style.setProperty('--surface-2','color-mix(in srgb, '+(t.subAlt||t.bg)+' 78%, '+t.text+')');r.style.setProperty('--muted-foreground',t.sub||t.text);r.style.setProperty('--border','color-mix(in srgb, '+(t.sub||t.text)+' 42%, '+t.bg+')');r.style.setProperty('--brass',t.main);r.style.setProperty('--brass-light','color-mix(in srgb, '+t.main+' 72%, white)');r.style.setProperty('--primary-foreground',t.primaryForeground||'#14110c');if(t.error)r.style.setProperty('--blunder',t.error);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t.bg);}catch(e){}})();`
