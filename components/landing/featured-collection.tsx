'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useCurrency } from '@/components/currency-context'
import { formatPrice, LOW_STOCK_THRESHOLD, products as fallbackProducts, type Product } from '@/lib/data'

const FILTER_TABS = [
  { id: 'Tous', label: 'Tout voir' },
  { id: 'Bazin', label: 'Bazin Riche' },
  { id: 'Maillots', label: 'Sport & Maillots' },
  { id: 'Mode', label: 'Mode & Chaussures' },
] as const

type FilterTab = (typeof FILTER_TABS)[number]['id']

/**
 * Vitrine interactive des pièces phares sur la page d'accueil,
 * avec filtrage par univers et conversion dynamique MRU / FCFA.
 */
export function FeaturedCollection({
  initialProducts,
}: {
  initialProducts?: Product[]
}) {
  const { currency } = useCurrency()
  const [activeTab, setActiveTab] = useState<FilterTab>('Tous')

  const sourceProducts =
    initialProducts && initialProducts.length > 0 ? initialProducts : fallbackProducts

  const displayedProducts = useMemo(() => {
    if (activeTab === 'Tous') return sourceProducts.slice(0, 6)
    if (activeTab === 'Mode') {
      return sourceProducts.filter((p) =>
        ['Robes', 'T-shirts', 'Chaussures', 'Accessoires', 'Mode'].includes(p.category)
      )
    }
    return sourceProducts.filter((p) => p.category === activeTab)
  }, [activeTab, sourceProducts])

  return (
    <section id="selection" className="mx-auto w-full max-w-7xl scroll-mt-28 px-5 py-16 sm:px-8 lg:py-24">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest text-primary uppercase">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Sélection du moment
          </span>
          <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Les pièces signatures de la saison
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Prix affichés en {currency} (modifiable dans l&apos;en-tête). Passez directement
            commande en boutique ou via WhatsApp.
          </p>
        </div>

        {/* Onglets de filtre */}
        <div
          role="tablist"
          aria-label="Filtrer la sélection par univers"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition-all sm:text-sm ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Grille éditoriale des produits */}
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {displayedProducts.map((product) => {
          const isOut = product.stock === 0
          const isLow = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD

          return (
            <Link
              key={product.id}
              href="/boutique"
              className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted">
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="bg-background/90 backdrop-blur-sm">
                    {product.category}
                  </Badge>
                  {isOut ? (
                    <Badge variant="destructive">Rupture</Badge>
                  ) : isLow ? (
                    <Badge className="bg-amber-500/90 text-white">Stock limité</Badge>
                  ) : (
                    <Badge className="bg-primary/90 text-primary-foreground">Disponible</Badge>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                    {product.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isOut
                      ? 'Réassort en cours'
                      : `${product.stock} pièce${product.stock > 1 ? 's' : ''} en atelier`}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3.5">
                  <span className="text-base font-semibold text-foreground">
                    {formatPrice(product.price, currency)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                    Voir en boutique
                    <ArrowRight
                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      <div className="mt-10 flex justify-center">
        <Link
          href="/boutique"
          className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-accent px-6 py-3 text-sm font-semibold text-primary transition-all hover:bg-primary hover:text-primary-foreground"
        >
          Accéder à tout le catalogue en ligne
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
