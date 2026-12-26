import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, BarChart3, CheckCircle2, PackageCheck, ShieldCheck, ShoppingBag, ShoppingCart } from 'lucide-react'
import { LoginForm } from '@/components/auth/login-form'
import { ThemeToggle } from '@/components/theme-provider'

export const metadata = {
  title: 'Espace Gérant & Caisse — Connexion',
  description: 'Connexion sécurisée à l’espace de gestion et de caisse Maison B.A.S.S.',
}

const highlights = [
  {
    icon: BarChart3,
    title: 'Pilotage en temps réel',
    desc: 'Chiffre d’affaires, panier moyen et meilleures ventes synchronisés avec MySQL.',
  },
  {
    icon: ShoppingCart,
    title: 'Caisse & Encaissement rapide',
    desc: 'Validation instantanée des tickets avec mise à jour automatique des stocks.',
  },
  {
    icon: PackageCheck,
    title: 'Contrôle des inventaires',
    desc: 'Alertes de rupture et suivi des articles entre Dakar et Nouakchott.',
  },
]

export default function ConnexionPage() {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-12">
      {/* PANNEAU GAUCHE : IDENTITÉ & CONTEXTE POS */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:col-span-5 lg:flex xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-sidebar-primary/25 blur-3xl"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/accueil" className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-sidebar-primary font-semibold tracking-wider text-sidebar-primary-foreground shadow-sm">
              MBS
            </div>
            <div className="leading-tight">
              <p className="text-base font-semibold text-white">Maison B.A.S.S.</p>
              <p className="text-xs tracking-wider text-sidebar-foreground/65 uppercase">
                Portail Interne
              </p>
            </div>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-sidebar-border bg-sidebar-accent/70 px-3 py-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Serveur actif
          </span>
        </div>

        <div className="relative z-10 my-auto py-10">
          <div className="relative mb-8 aspect-[16/10] w-full overflow-hidden rounded-2xl border border-sidebar-border">
            <Image
              src="/products/bazin-homme.png"
              alt="Maison B.A.S.S. Collection"
              fill
              sizes="40vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <p className="text-xs font-semibold tracking-widest text-amber-300 uppercase">
                Sénégal • Mauritanie
              </p>
              <p className="mt-1 text-lg font-semibold">
                Gestion unifiée Boutique, Caisse &amp; Stocks
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {highlights.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-accent text-amber-300">
                  <Icon className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">{title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-sidebar-foreground/75">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-sidebar-border pt-6 text-xs text-sidebar-foreground/70">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-sidebar-primary" aria-hidden="true" />
            Session chiffrée par cookie HttpOnly
          </span>
          <Link
            href="/boutique"
            className="inline-flex items-center gap-1.5 font-medium text-white transition-colors hover:text-amber-300"
          >
            <ShoppingBag className="size-3.5" aria-hidden="true" />
            Voir la boutique
          </Link>
        </div>
      </aside>

      {/* PANNEAU DROIT : FORMULAIRE DE CONNEXION */}
      <div className="flex flex-col bg-muted/35 lg:col-span-7">
        <header className="mx-auto flex w-full max-w-xl items-center justify-between px-6 py-5">
          <Link
            href="/accueil"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Retour à l&apos;accueil
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle showLabel />
            <Link
              href="/boutique"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline sm:text-sm"
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              Boutique publique
            </Link>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-6 py-8">
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <div className="mb-4 flex items-center gap-3 lg:hidden">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground">
                  MBS
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">Maison B.A.S.S.</p>
                  <p className="text-xs text-muted-foreground">Espace Gérant &amp; Caisse</p>
                </div>
              </div>

              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Connexion au portail
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Choisissez votre profil et saisissez vos identifiants pour ouvrir votre session.
              </p>
            </div>

            <LoginForm />
          </div>
        </main>
      </div>
    </div>
  )
}
