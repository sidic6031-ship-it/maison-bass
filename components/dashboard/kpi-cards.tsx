'use client'

import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { useCurrency } from '@/components/currency-context'
import { formatPrice } from '@/lib/data'
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  PackageCheck,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react'

interface KpiCardsProps {
  revenue: number
  salesCount: number
  itemsSoldCount: number
  outOfStockCount: number
  lowStockCount: number
  inventoryValue: number
  totalProductsCount: number
  periodLabel: string
  isAdmin?: boolean
  netMargin?: number | null
  marginPercent?: number | null
}

/**
 * Cartes de synthèse financière et opérationnelle synchronisées
 * avec les filtres de période et les données réelles Postgres.
 */
export function KpiCards({
  revenue,
  salesCount,
  itemsSoldCount,
  outOfStockCount,
  lowStockCount,
  inventoryValue,
  totalProductsCount,
  periodLabel,
  isAdmin = false,
  netMargin = null,
  marginPercent = null,
}: KpiCardsProps) {
  const { currency } = useCurrency()

  const averageBasket = salesCount > 0 ? Math.round(revenue / salesCount) : 0
  const alertCount = outOfStockCount + lowStockCount

  const kpis = [
    {
      label: "Chiffre d'affaires",
      value: formatPrice(revenue, currency),
      icon: TrendingUp,
      sub: periodLabel,
      tone: 'primary' as const,
      href: '/historique',
    },
    {
      label: 'Commandes encaissées',
      value: String(salesCount),
      icon: Receipt,
      sub:
        salesCount > 0
          ? `Panier moy. ${formatPrice(averageBasket, currency)}`
          : 'Aucune vente sur la période',
      tone: 'primary' as const,
      href: '/historique',
    },
    {
      label: 'Articles vendus',
      value: String(itemsSoldCount),
      icon: ShoppingBag,
      sub:
        salesCount > 0
          ? `${(itemsSoldCount / salesCount).toFixed(1)} article(s) / ticket`
          : 'Volume des sorties',
      tone: 'primary' as const,
      href: '/caisse',
    },
    {
      label: 'Alertes de stock',
      value: String(alertCount),
      icon: alertCount > 0 ? AlertTriangle : PackageCheck,
      sub:
        alertCount > 0
          ? `${outOfStockCount} rupture(s) • ${lowStockCount} faible(s)`
          : `${totalProductsCount} référence(s) saine(s)`,
      tone: alertCount > 0 ? ('warning' as const) : ('success' as const),
      href: '/stocks',
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Bandeau financier principal */}
      <Card className="overflow-hidden border-primary/20 bg-primary text-primary-foreground shadow-sm">
        <CardContent className="flex flex-col gap-6 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-primary-foreground/15">
                <TrendingUp className="size-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-primary-foreground/80">
                Performance — {periodLabel}
              </p>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {formatPrice(revenue, currency)}
            </p>
            <p className="mt-1.5 text-sm text-primary-foreground/75">
              {salesCount} vente{salesCount > 1 ? 's' : ''} • {itemsSoldCount} article
              {itemsSoldCount > 1 ? 's' : ''} vendu{itemsSoldCount > 1 ? 's' : ''} • Panier moyen :{' '}
              <span className="font-semibold text-primary-foreground">
                {formatPrice(averageBasket, currency)}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-primary-foreground/10 p-4 sm:flex sm:items-center sm:gap-6">
            {isAdmin ? (
              <>
                <div>
                  <p className="text-xs text-primary-foreground/70">Marge brute réelle</p>
                  <p className="mt-1 text-base font-semibold text-primary-foreground sm:text-lg tabular-nums">
                    {netMargin !== null ? (
                      <>
                        {formatPrice(netMargin, currency)}
                        {marginPercent !== null ? (
                          <span className="ml-1.5 text-xs opacity-85">({marginPercent}%)</span>
                        ) : null}
                      </>
                    ) : (
                      'En attente de ventes'
                    )}
                  </p>
                </div>
                <div className="hidden h-9 w-px bg-primary-foreground/20 sm:block" />
              </>
            ) : null}
            <div>
              <p className="flex items-center gap-1.5 text-xs text-primary-foreground/70">
                <Boxes className="size-3.5" aria-hidden="true" />
                Valeur du stock actuel
              </p>
              <p className="mt-1 text-base font-semibold text-primary-foreground sm:text-lg">
                {formatPrice(inventoryValue, currency)}
              </p>
            </div>
            <div className="hidden h-9 w-px bg-primary-foreground/20 sm:block" />
            <div>
              <p className="text-xs text-primary-foreground/70">Catalogue actif</p>
              <p className="mt-1 text-base font-semibold text-primary-foreground sm:text-lg">
                {totalProductsCount} produit{totalProductsCount > 1 ? 's' : ''}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grille des 4 KPI opérationnels */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, sub, tone, href }) => {
          const iconStyles =
            tone === 'warning'
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : tone === 'success'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-accent text-primary'

          return (
            <Link key={label} href={href} className="group block">
              <Card className="h-full border-border transition-all hover:border-primary/40 hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-muted-foreground">{label}</p>
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconStyles}`}
                    >
                      <Icon className="size-4.5" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {value}
                  </p>
                  <p className="mt-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>{sub}</span>
                    <ArrowUpRight
                      className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
