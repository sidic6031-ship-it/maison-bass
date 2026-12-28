'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCurrency } from '@/components/currency-context'
import { formatPrice } from '@/lib/data'
import { ArrowRight, Clock, Receipt } from 'lucide-react'

interface SaleEntry {
  id: string
  date: string
  total: number
  paymentMethod?: string
  source?: 'POS' | 'ONLINE'
  items: Array<{ name?: string; qty?: number; quantity?: number }>
}

/**
 * Aperçu des 5 dernières transactions enregistrées en base Postgres.
 */
export function RecentSales({ sales }: { sales: SaleEntry[] }) {
  const { currency } = useCurrency()
  const recent = sales.slice(0, 5)

  return (
    <Card className="flex h-full flex-col border-border">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="size-4 text-primary" aria-hidden="true" />
            Dernières ventes
          </CardTitle>
          <CardDescription>Tickets récents enregistrés</CardDescription>
        </div>
        <Link
          href="/historique"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Historique
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="flex-1">
        {recent.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border text-center">
            <p className="text-sm font-medium text-foreground">Aucune transaction</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Les ventes validées en caisse apparaîtront ici.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {recent.map((sale) => {
              const totalQty = Array.isArray(sale.items)
                ? sale.items.reduce((sum, it) => sum + Number(it.quantity ?? it.qty ?? 0), 0)
                : 0
              const firstNames = Array.isArray(sale.items)
                ? sale.items
                    .map((it) => it.name)
                    .filter(Boolean)
                    .slice(0, 2)
                    .join(', ')
                : 'Articles divers'
              const dateLabel = new Date(sale.date).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })

              return (
                <li
                  key={sale.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/25 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {firstNames || 'Vente boutique'}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3 shrink-0" aria-hidden="true" />
                      <span>{dateLabel}</span>
                      <span>•</span>
                      <span>
                        {totalQty} article{totalQty > 1 ? 's' : ''}
                      </span>
                      {sale.paymentMethod ? (
                        <>
                          <span>•</span>
                          <span className="font-medium text-foreground">{sale.paymentMethod}</span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-primary tabular-nums">
                    {formatPrice(sale.total, currency)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
