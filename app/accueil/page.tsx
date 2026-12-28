import Link from 'next/link'
import Image from 'next/image'
import prisma from '@/lib/prisma'
import { safeDbQuery } from '@/lib/db-safe'
import { inferCategory } from '@/lib/catalog'
import { LandingHeader } from '@/components/landing/landing-header'

export const dynamic = 'force-dynamic'
import { FeaturedCollection } from '@/components/landing/featured-collection'
import { ClubForm } from '@/components/landing/club-form'
import { ManageCookiesButton } from '@/components/cookie-banner'
import { contactInfo } from '@/lib/data'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react'

export const metadata = {
  title: 'Accueil — Bazin Riche, Maillots & Mode Africaine',
  description:
    'Maison B.A.S.S. : l’alliance du bazin riche d’exception, des maillots de sport et de la mode contemporaine entre le Sénégal et la Mauritanie.',
}

const universes = [
  {
    title: 'Bazin Riche & Cérémonies',
    subtitle: 'Éclat & prestige',
    desc: 'Coupes nobles et tombé impeccable pour mariages, Tabaski et grandes réceptions.',
    image: '/products/bazin-homme.png',
    alt: 'Tenue en bazin riche Maison B.A.S.S.',
  },
  {
    title: 'Maillots & Sport',
    subtitle: 'Esprit terrain',
    desc: 'Les maillots tendance et pièces sportives pour afficher vos couleurs avec style.',
    image: '/products/maillot-foot.png',
    alt: 'Maillot de sport Maison B.A.S.S.',
  },
  {
    title: 'Mode Africaine & Wax',
    subtitle: 'Allure contemporaine',
    desc: 'Robes, ensembles et prêts-à-porter inspirés des motifs d’Afrique de l’Ouest.',
    image: '/products/robe-wax.png',
    alt: 'Robe wax ankara Maison B.A.S.S.',
  },
  {
    title: 'Chaussures & Accessoires',
    subtitle: 'Finitions urbaines',
    desc: 'Sneakers, casquettes et essentiels coton pour signer chaque silhouette.',
    image: '/products/sneakers.png',
    alt: 'Sneakers bleu marine Maison B.A.S.S.',
  },
]

const marqueeItems = [
  'BAZIN RICHE SÉLECTIONNÉ',
  'MAILLOTS & STREETWEAR',
  'DAKAR ↔ NOUAKCHOTT',
  'MODE AFRICAINE CONTEMPORAINE',
  'COMMANDE DIRECTE WHATSAPP',
  'PAIEMENT & RETRAIT DE PROXIMITÉ',
]

const craftPillars = [
  {
    icon: Award,
    title: 'Exigence sur les matières',
    desc: 'Des tissus bazin au brillant authentique, des cotons respirants et des maillots sélectionnés pièce par pièce.',
  },
  {
    icon: MapPin,
    title: 'Ancrage Sénégal & Mauritanie',
    desc: 'Une double présence locale à Dakar et Nouakchott pour livrer rapidement et rester proche de nos clients.',
  },
  {
    icon: MessageCircle,
    title: 'Conseil humain sur WhatsApp',
    desc: 'Besoin d’une taille, d’un coloris ou d’un devis cérémonie ? Notre équipe vous répond directement avant expédition.',
  },
]

const clubBenefits = [
  'Accès prioritaire aux nouveaux arrivages de Bazin Riche',
  'Alertes dès la sortie des nouveaux maillots et sneakers',
  'Offres réservées aux membres entre Dakar et Nouakchott',
]

export default async function AccueilPage() {
  const { data: dbProducts } = await safeDbQuery(
    () =>
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
    []
  )

  const featuredProducts = dbProducts.map((p) => ({
    id: p.id,
    name: p.name,
    category: inferCategory(p.name, p.description, p.category),
    price: p.price,
    stock: p.stock,
    image: p.image_url || '/placeholder.svg',
  }))

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <LandingHeader />

      <main className="flex-1">
        {/* 1. HERO ÉDITORIAL ASYMÉTRIQUE (INSPIRATION TONGORO × MAISON CHÂTEAU ROUGE) */}
        <section className="relative overflow-hidden border-b border-border/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 -z-10 h-96 w-96 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:py-20">
            {/* Colonne texte */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent px-3.5 py-1.5 text-xs font-semibold tracking-wide text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                <span>Maison de Mode &amp; Sport • Dakar — Nouakchott</span>
              </div>

              <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
                L&apos;allure du Bazin Riche, l&apos;énergie du Sport &amp; de la Mode.
              </h1>

              <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                Maison B.A.S.S. réunit l&apos;élégance des grandes cérémonies ouest-africaines et
                l&apos;audace du vestiaire urbain. Des pièces choisies avec exigence pour habiller
                le Sénégal et la Mauritanie.
              </p>

              {/* Actions principales */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/boutique"
                  className="inline-flex items-center gap-2.5 rounded-full bg-primary px-7 py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary/90"
                >
                  <ShoppingBag className="size-4" aria-hidden="true" />
                  Explorer la boutique
                </Link>

                <a
                  href="#univers"
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  Découvrir les univers
                  <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              </div>

              {/* Bandeau de réassurance */}
              <div className="mt-10 grid grid-cols-1 gap-4 border-t border-border/80 pt-6 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Qualité vérifiée</p>
                    <p className="text-xs text-muted-foreground">Bazin &amp; textiles choisis</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Livraison locale</p>
                    <p className="text-xs text-muted-foreground">Sénégal &amp; Mauritanie</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Service WhatsApp</p>
                    <p className="text-xs text-muted-foreground">Accompagnement direct</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Colonne visuelle asymétrique */}
            <div className="lg:col-span-6">
              <div className="grid grid-cols-12 items-stretch gap-3 sm:gap-4">
                {/* Grande carte lookbook */}
                <div className="group relative col-span-7 overflow-hidden rounded-3xl border border-border bg-card shadow-md">
                  <div className="relative aspect-[3/4] h-full w-full">
                    <Image
                      src="/products/bazin-homme.png"
                      alt="Bazin riche homme Maison B.A.S.S."
                      fill
                      priority
                      sizes="(max-width: 1024px) 60vw, 30vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-4 text-white sm:p-5">
                      <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                        Signature Atelier
                      </span>
                      <p className="mt-1.5 text-sm font-semibold sm:text-base">
                        Bazin Riche d&apos;Exception
                      </p>
                    </div>
                  </div>
                </div>

                {/* Deux cartes superposées à droite */}
                <div className="col-span-5 grid grid-rows-2 gap-3 sm:gap-4">
                  <div className="group relative overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
                    <div className="relative h-full min-h-[140px] w-full">
                      <Image
                        src="/products/robe-wax.png"
                        alt="Robe wax ankara Maison B.A.S.S."
                        fill
                        priority
                        sizes="(max-width: 1024px) 40vw, 20vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 text-white">
                        <p className="text-xs font-semibold sm:text-sm">Mode &amp; Wax</p>
                      </div>
                    </div>
                  </div>

                  <div className="group relative overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
                    <div className="relative h-full min-h-[140px] w-full">
                      <Image
                        src="/products/maillot-foot.png"
                        alt="Maillot de football Maison B.A.S.S."
                        fill
                        sizes="(max-width: 1024px) 40vw, 20vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 text-white">
                        <p className="text-xs font-semibold sm:text-sm">Sport &amp; Maillots</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. RUBAN MANIFESTE DÉFILANT */}
        <div
          aria-hidden="true"
          className="overflow-hidden border-b border-sidebar-border bg-sidebar py-3 text-sidebar-foreground"
        >
          <div className="animate-maison-marquee flex w-max items-center gap-8 whitespace-nowrap text-xs font-semibold tracking-[0.2em] uppercase">
            {[...marqueeItems, ...marqueeItems].map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-8">
                <span>{item}</span>
                <span className="text-amber-300">✦</span>
              </span>
            ))}
          </div>
        </div>

        {/* 3. NOS UNIVERS (GRILLE VISUELLE INSPIRÉE DE TONGORO) */}
        <section id="univers" className="border-b border-border/70 bg-muted/35 scroll-mt-28">
          <div className="mx-auto w-full max-w-7xl px-5 py-16 sm:px-8 lg:py-24">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest text-primary uppercase">
                  <Compass className="size-3.5" aria-hidden="true" />
                  Collections &amp; Univers
                </span>
                <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Quatre signatures, une seule maison
                </h2>
              </div>
              <Link
                href="/boutique"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-primary/80"
              >
                Tout voir en boutique
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {universes.map((u) => (
                <Link
                  key={u.title}
                  href="/boutique"
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                    <Image
                      src={u.image}
                      alt={u.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-[11px] font-semibold tracking-widest text-primary uppercase">
                        {u.subtitle}
                      </p>
                      <h3 className="mt-1 text-lg font-semibold text-foreground">{u.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{u.desc}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition-colors group-hover:text-primary">
                      Découvrir cet univers
                      <ArrowRight
                        className="size-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 4. VITRINE INTERACTIVE DES PIÈCES PHARES */}
        <FeaturedCollection initialProducts={featuredProducts} />

        {/* 5. BLOC STORYTELLING SOMBRE "L'ESPRIT MAISON B.A.S.S." */}
        <section id="maison" className="scroll-mt-28 bg-sidebar text-sidebar-foreground">
          <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:py-24">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sidebar-border bg-sidebar-accent px-3.5 py-1 text-xs font-semibold tracking-widest text-amber-300 uppercase">
                Savoir-faire &amp; Proximité
              </span>
              <h2 className="mt-4 text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Entre Dakar et Nouakchott, l&apos;élégance accessible sans compromis.
              </h2>
              <p className="mt-4 max-w-2xl text-pretty text-sm leading-relaxed text-sidebar-foreground/80 sm:text-base">
                Maison B.A.S.S. est née d&apos;une conviction simple : proposer dans un même lieu
                des pièces de cérémonie irréprochables et des articles sport &amp; lifestyle
                actuels, avec un accompagnement humain et transparent.
              </p>

              <div className="mt-8 grid gap-5 sm:grid-cols-3">
                {craftPillars.map(({ icon: Icon, title, desc }) => (
                  <div
                    key={title}
                    className="rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-5"
                  >
                    <div className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-white">{title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-sidebar-foreground/75">
                      {desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-sidebar-border">
                  <Image
                    src="/products/tshirt-blanc.png"
                    alt="T-shirt coton blanc Maison B.A.S.S."
                    fill
                    sizes="(max-width: 1024px) 50vw, 22vw"
                    className="object-cover"
                  />
                </div>
                <div className="relative mt-8 aspect-[3/4] overflow-hidden rounded-2xl border border-sidebar-border">
                  <Image
                    src="/products/casquette.png"
                    alt="Casquette marine Maison B.A.S.S."
                    fill
                    sizes="(max-width: 1024px) 50vw, 22vw"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. CLUB PRIVÉ WHATSAPP */}
        <section id="club" className="scroll-mt-28 bg-muted/35">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:py-24">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest text-primary uppercase">
                Communauté Maison B.A.S.S.
              </span>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Soyez informé avant tout le monde des nouveaux arrivages
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Nos plus belles pièces partent souvent dès la mise en ligne. Rejoignez le club
                WhatsApp pour recevoir les photos en direct de nos ateliers et boutiques.
              </p>

              <ul className="mt-6 flex flex-col gap-3">
                {clubBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-sm text-foreground">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6">
              <ClubForm />
            </div>
          </div>
        </section>
      </main>

      {/* 7. PIED DE PAGE COMPLET */}
      <footer id="contact" className="scroll-mt-20 border-t border-border bg-sidebar text-sidebar-foreground">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
                MBS
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Maison B.A.S.S.</p>
                <p className="text-xs text-sidebar-foreground/60">Mode &amp; Sport</p>
              </div>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-sidebar-foreground/75">
              Élégance, bazin de qualité, maillots et mode africaine. À votre service au Sénégal et
              en Mauritanie.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Navigation</h3>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm text-sidebar-foreground/80">
              <li>
                <Link href="/boutique" className="transition-colors hover:text-white">
                  La Boutique en ligne
                </Link>
              </li>
              <li>
                <a href="#univers" className="transition-colors hover:text-white">
                  Nos Univers
                </a>
              </li>
              <li>
                <a href="#selection" className="transition-colors hover:text-white">
                  Sélection du moment
                </a>
              </li>
              <li>
                <a href="#club" className="transition-colors hover:text-white">
                  Club VIP WhatsApp
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Contact</h3>
            <ul className="mt-4 flex flex-col gap-3 text-sm">
              <li>
                <a
                  href={`mailto:${contactInfo.email}`}
                  className="flex items-center gap-2.5 text-sidebar-foreground/80 transition-colors hover:text-white"
                >
                  <Mail className="size-4 shrink-0" aria-hidden="true" />
                  {contactInfo.email}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Boutiques &amp; Téléphone</h3>
            <ul className="mt-4 flex flex-col gap-3 text-sm">
              <li>
                <a
                  href={`tel:${contactInfo.phoneMauritaniaHref}`}
                  className="flex items-center gap-2.5 text-sidebar-foreground/80 transition-colors hover:text-white"
                >
                  <Phone className="size-4 shrink-0" aria-hidden="true" />
                  <span>
                    Mauritanie
                    <span className="block text-sidebar-foreground/60">
                      {contactInfo.phoneMauritania}
                    </span>
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={`tel:${contactInfo.phoneSenegalHref}`}
                  className="flex items-center gap-2.5 text-sidebar-foreground/80 transition-colors hover:text-white"
                >
                  <Phone className="size-4 shrink-0" aria-hidden="true" />
                  <span>
                    Sénégal
                    <span className="block text-sidebar-foreground/60">
                      {contactInfo.phoneSenegal}
                    </span>
                  </span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-sidebar-border">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="text-xs text-sidebar-foreground/60">
              © {new Date().getFullYear()} Maison B.A.S.S. Tous droits réservés.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <Link
                href="/mentions-legales"
                className="text-sidebar-foreground/70 transition-colors hover:text-white"
              >
                Mentions légales
              </Link>
              <Link
                href="/confidentialite"
                className="text-sidebar-foreground/70 transition-colors hover:text-white"
              >
                Confidentialité
              </Link>
              <Link
                href="/cgu"
                className="text-sidebar-foreground/70 transition-colors hover:text-white"
              >
                CGU
              </Link>
              <ManageCookiesButton />
              <Link
                href="/connexion"
                className="inline-flex items-center gap-1.5 font-medium text-sidebar-foreground/60 transition-colors hover:text-white"
              >
                <Lock className="size-3.5" aria-hidden="true" />
                Espace Gérant
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
