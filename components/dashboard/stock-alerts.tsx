'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { LOW_STOCK_THRESHOLD } from '@/lib/data'
import { AlertTriangle, ArrowRight, CheckCircle2, PackagePlus } from 'lucide-react'

interface StockProduct {
  id: string
  name: string
  stock: number
  price: number
}

/**
 * Widget d'alertes prioritaires affichant les articles en rupture
 * ou sous le seuil critique de stock avec accès direct au réassort.
 */
export function StockAlerts({ products }: { products: StockProduct[] }) {
  const alerts = products
    .filter((p) => p.stock <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 6)

  return (
    <Card className="flex h-full flex-col border-border">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4 text-amber-500" aria-hidden="true" />
            Alertes de stock
          </CardTitle>
          <CardDescription>Seuil critique ≤ {LOW_STOCK_THRESHOLD} unités</CardDescription>
        </div>
        <Link
          href="/stocks"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Inventaire
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        {alerts.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 px-4 py-8 text-center">
            <CheckCircle2 className="size-8 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-foreground">Tous les stocks sont sains</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Aucun article en rupture ni sous le seuil critique.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {alerts.map((product) => {
              const isOut = product.stock === 0
              return (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/30 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {isOut ? 'Réapprovisionnement urgent' : 'Stock bientôt épuisé'}
                    </p>
                  </div>
                  {isOut ? (
                    <Badge variant="destructive">Rupture (0)</Badge>
                  ) : (
                    <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300">
                      {product.stock} restant{product.stock > 1 ? 's' : ''}
                    </Badge>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <Link
          href="/stocks/ajouter"
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <PackagePlus className="size-4 text-primary" aria-hidden="true" />
          Ajouter / réapprovisionner un article
        </Link>
      </CardContent>
    </Card>
  )
}
