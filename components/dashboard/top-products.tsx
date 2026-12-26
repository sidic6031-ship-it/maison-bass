'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useCurrency } from '@/components/currency-context'
import { formatPrice } from '@/lib/data'

export interface TopProductItem {
  name: string
  category?: string
  sold: number
  revenue: number
}

interface TopProductsProps {
  products: TopProductItem[]
  subtitle?: string
}

/**
 * Classement des 5 meilleurs articles vendus sur la période sélectionnée.
 */
export function TopProducts({
  products,
  subtitle = 'Basé sur la période sélectionnée',
}: TopProductsProps) {
  const { currency } = useCurrency()
  const safeProducts = Array.isArray(products) ? products : []
  const maxSold = safeProducts.length > 0 ? Math.max(...safeProducts.map((p) => p.sold), 1) : 1

  return (
    <Card className="h-full border-border">
      <CardHeader>
        <CardTitle className="text-base">Top 5 des articles vendus</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Article</TableHead>
              <TableHead className="text-right">Qté</TableHead>
              <TableHead className="text-right">Recette</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {safeProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                  Aucune vente enregistrée sur cette période.
                </TableCell>
              </TableRow>
            ) : (
              safeProducts.map((p, i) => {
                const soldQty = Number(p.sold) || 0
                const revAmount = Number(p.revenue) || 0
                const ratio = Math.round((soldQty / maxSold) * 100)

                return (
                  <TableRow key={p.name || i}>
                    <TableCell>
                      <span
                        className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                          i === 0
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {i + 1}
                      </span>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-foreground">{p.name || 'Produit'}</p>
                      <div className="mt-1.5 h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{soldQty}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatPrice(revAmount, currency)}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
