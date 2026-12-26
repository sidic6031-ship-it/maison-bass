'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CurrencySwitcher } from '@/components/currency-context'
import { ThemeToggle } from '@/components/theme-provider'
import { ArrowRight, Lock, Menu, ShoppingBag, Sparkles, X } from 'lucide-react'

const navLinks = [
  { href: '#univers', label: 'Univers' },
  { href: '#selection', label: 'Sélection' },
  { href: '#maison', label: 'La Maison' },
  { href: '#club', label: 'Club VIP' },
  { href: '#contact', label: 'Contact' },
]

/**
 * En-tête éditorial de la page d'accueil avec bandeau d'annonce,
 * navigation par ancres, sélecteur de devise (MRU / FCFA) et accès boutique.
 */
export function LandingHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
      {/* Bandeau d'annonce Dakar / Nouakchott */}
      <div className="bg-sidebar px-4 py-2 text-center text-xs font-medium tracking-wide text-sidebar-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-amber-300" aria-hidden="true" />
          <span>
            Dakar &amp; Nouakchott — Bazin Riche, Maillots &amp; Mode • Commande rapide sur WhatsApp
          </span>
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        {/* Identité de marque */}
        <Link href="/accueil" className="flex items-center gap-3 group">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary font-semibold tracking-wider text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
            MBS
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Maison B.A.S.S.
            </p>
            <p className="text-[11px] font-medium tracking-widest text-muted-foreground uppercase">
              Sénégal • Mauritanie
            </p>
          </div>
        </Link>

        {/* Navigation bureau */}
        <nav aria-label="Navigation d'accueil" className="hidden items-center gap-7 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Actions droite */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <CurrencySwitcher />
          </div>

          <ThemeToggle />

          <Link
            href="/boutique"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 sm:px-5 sm:text-sm"
          >
            <ShoppingBag className="size-4" aria-hidden="true" />
            <span>Boutique</span>
          </Link>

          <Link
            href="/connexion"
            className="hidden items-center gap-1.5 rounded-full border border-border px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:inline-flex sm:text-sm"
          >
            <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Gérant</span>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-muted lg:hidden"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Menu mobile */}
      {mobileOpen ? (
        <div className="border-t border-border bg-card px-5 py-4 lg:hidden">
          <nav aria-label="Navigation mobile" className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <div className="flex items-center gap-2">
                <CurrencySwitcher />
                <ThemeToggle showLabel />
              </div>
              <Link
                href="/connexion"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-xs font-medium text-foreground"
              >
                <Lock className="size-3.5" aria-hidden="true" />
                Espace gérant
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
