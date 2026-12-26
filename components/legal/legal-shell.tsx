import Link from 'next/link'
import { ArrowLeft, ShoppingBag } from 'lucide-react'
import { LandingHeader } from '@/components/landing/landing-header'

interface LegalSection {
  title: string
  body: string[]
}

/**
 * Gabarit partagé pour les pages légales (Mentions légales, Confidentialité, CGU).
 */
export function LegalShell({
  badge,
  title,
  updatedAt,
  sections,
}: {
  badge: string
  title: string
  updatedAt: string
  sections: LegalSection[]
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <LandingHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/accueil"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Retour à l&apos;accueil
          </Link>

          <Link
            href="/boutique"
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:text-sm"
          >
            <ShoppingBag className="size-3.5" aria-hidden="true" />
            Accéder à la boutique
          </Link>
        </div>

        <article className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-10">
          <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold tracking-wider text-primary uppercase">
            {badge}
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">Dernière mise à jour : {updatedAt}</p>

          <div className="mt-8 space-y-7 border-t border-border pt-7">
            {sections.map((section) => (
              <section key={section.title} className="space-y-2.5">
                <h2 className="text-lg font-semibold text-foreground">{section.title}</h2>
                {section.body.map((paragraph, idx) => (
                  <p key={idx} className="text-sm leading-relaxed text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-4 border-t border-border pt-6 text-xs font-medium text-primary">
            <Link href="/mentions-legales" className="hover:underline">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="hover:underline">
              Confidentialité
            </Link>
            <Link href="/cgu" className="hover:underline">
              Conditions Générales (CGU)
            </Link>
          </div>
        </article>
      </main>
    </div>
  )
}
