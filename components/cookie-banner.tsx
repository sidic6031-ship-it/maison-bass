'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Analytics } from '@vercel/analytics/next'
import { Cookie, ShieldCheck, X } from 'lucide-react'

type ConsentState = 'all' | 'essential' | null

const CONSENT_KEY = 'mbs_cookie_consent'

/**
 * Bandeau de consentement aux cookies + activation conditionnelle de Vercel Analytics.
 */
export function CookieBannerAndAnalytics() {
  const [consent, setConsent] = useState<ConsentState>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY)
      if (saved === 'all' || saved === 'essential') {
        setConsent(saved)
        setIsVisible(false)
      } else {
        setIsVisible(true)
      }
    } catch {
      setIsVisible(true)
    }

    const handleReopen = () => setIsVisible(true)
    window.addEventListener('mbs-open-cookies', handleReopen)
    return () => window.removeEventListener('mbs-open-cookies', handleReopen)
  }, [])

  function saveConsent(choice: 'all' | 'essential') {
    setConsent(choice)
    setIsVisible(false)
    try {
      localStorage.setItem(CONSENT_KEY, choice)
    } catch {
      // localStorage indisponible
    }
    document.cookie = `${CONSENT_KEY}=${choice}; Path=/; Max-Age=15552000; SameSite=Lax`
  }

  return (
    <>
      {consent === 'all' ? <Analytics /> : null}

      {isVisible ? (
        <aside
          role="dialog"
          aria-label="Gestion des cookies"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-border bg-card/95 p-4 shadow-2xl backdrop-blur-md sm:p-5 print:hidden"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                <Cookie className="size-4.5" aria-hidden="true" />
              </div>
              <div className="space-y-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                <p className="font-semibold text-foreground">Respect de votre vie privée</p>
                <p>
                  Maison B.A.S.S. utilise des traceurs essentiels (session, panier, thème) et, avec
                  votre accord, des statistiques anonymes de fréquentation.{' '}
                  <Link
                    href="/confidentialite"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Politique de confidentialité
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => saveConsent('essential')}
                className="h-9 rounded-full border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                Essentiels uniquement
              </button>
              <button
                type="button"
                onClick={() => saveConsent('all')}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
              >
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Tout accepter
              </button>
              {consent !== null ? (
                <button
                  type="button"
                  onClick={() => setIsVisible(false)}
                  aria-label="Fermer"
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
          </div>
        </aside>
      ) : null}
    </>
  )
}

/**
 * Bouton discret pour rouvrir les préférences cookies depuis le pied de page.
 */
export function ManageCookiesButton({
  className = 'text-xs text-sidebar-foreground/70 underline-offset-2 transition-colors hover:text-white hover:underline',
}: {
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent('mbs-open-cookies'))}
      className={className}
    >
      Gérer les cookies
    </button>
  )
}
