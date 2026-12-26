import Link from 'next/link'
import { ArrowLeft, ShoppingBag } from 'lucide-react'
import { LandingHeader } from '@/components/landing/landing-header'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <LandingHeader />

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 text-center shadow-sm sm:p-10">
          <span className="inline-flex rounded-full bg-accent px-3.5 py-1 text-xs font-semibold tracking-widest text-primary uppercase">
            Erreur 404
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Page introuvable
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            La page que vous recherchez a été déplacée ou n&apos;existe plus. Retrouvez nos
            collections de Bazin Riche, Maillots et Mode directement en boutique.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/boutique"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              Découvrir la boutique
            </Link>
            <Link
              href="/accueil"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Retour à l&apos;accueil
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
