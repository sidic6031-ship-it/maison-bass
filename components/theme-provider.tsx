'use client'

import * as React from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const STORAGE_KEY = 'maison_bass_theme'

type ThemeContextValue = {
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  setTheme: (next: ThemePreference) => void
  toggleTheme: () => void
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null)

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyThemeToDocument(preference: ThemePreference): ResolvedTheme {
  const resolved = preference === 'system' ? getSystemTheme() : preference
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(resolved)
  root.style.colorScheme = resolved
  return resolved
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

/**
 * Fournisseur de thème Jour / Nuit sans dépendance externe,
 * synchronisé avec localStorage, préférence système et raccourci clavier "D".
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemePreference>('system')
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>('light')

  // Initialisation côté client depuis localStorage
  React.useEffect(() => {
    let stored: ThemePreference = 'system'
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw === 'light' || raw === 'dark' || raw === 'system') {
        stored = raw
      }
    } catch {
      // localStorage indisponible
    }
    setThemeState(stored)
    setResolvedTheme(applyThemeToDocument(stored))
  }, [])

  // Écoute des changements système (si mode "system") et synchronisation multi-onglets
  React.useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const handleMediaChange = () => {
      if (theme === 'system') {
        setResolvedTheme(applyThemeToDocument('system'))
      }
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next =
          e.newValue === 'light' || e.newValue === 'dark' || e.newValue === 'system'
            ? e.newValue
            : 'system'
        setThemeState(next)
        setResolvedTheme(applyThemeToDocument(next))
      }
    }

    media.addEventListener('change', handleMediaChange)
    window.addEventListener('storage', handleStorage)
    return () => {
      media.removeEventListener('change', handleMediaChange)
      window.removeEventListener('storage', handleStorage)
    }
  }, [theme])

  const setTheme = React.useCallback((next: ThemePreference) => {
    setThemeState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // localStorage indisponible
    }
    setResolvedTheme(applyThemeToDocument(next))
  }, [])

  const toggleTheme = React.useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }, [resolvedTheme, setTheme])

  // Raccourci clavier "D" hors champs de saisie
  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key.toLowerCase() !== 'd') return
      if (isTypingTarget(event.target)) return
      toggleTheme()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleTheme])

  const value = React.useMemo(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return ctx
}

/**
 * Bouton compact Jour / Nuit pour les barres de navigation.
 */
export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = mounted && resolvedTheme === 'dark'
  const label = isDark ? 'Mode jour' : 'Mode nuit'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={`${label} (touche D)`}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted"
    >
      {isDark ? (
        <Sun className="size-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="size-4 text-primary" aria-hidden="true" />
      )}
      {showLabel ? <span>{isDark ? 'Jour' : 'Nuit'}</span> : null}
    </button>
  )
}

/**
 * Sélecteur complet Jour / Nuit / Auto pour la page Paramètres.
 */
export function ThemeSegmentedControl() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const options: Array<{ id: ThemePreference; label: string; icon: typeof Sun }> = [
    { id: 'light', label: 'Mode Jour', icon: Sun },
    { id: 'dark', label: 'Mode Nuit', icon: Moon },
    { id: 'system', label: 'Automatique (Système)', icon: Monitor },
  ]

  return (
    <div
      role="radiogroup"
      aria-label="Choix du thème d'affichage"
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {options.map(({ id, label, icon: Icon }) => {
        const active = mounted && theme === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(id)}
            className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-left text-sm font-medium transition-all ${
              active
                ? 'border-primary bg-accent text-foreground ring-2 ring-primary/20'
                : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
            }`}
          >
            <Icon
              className={`size-4 shrink-0 ${active ? 'text-primary' : 'text-muted-foreground'}`}
              aria-hidden="true"
            />
            <span>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
