'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Minus,
  Package,
  PackagePlus,
  Plus,
  Search,
  TrendingUp,
  X,
} from 'lucide-react'
import { adjustProductStockAction } from '@/app/actions/product'
import { useCurrency } from '@/components/currency-context'
import { AddProductForm } from '@/components/stocks/dd-product-form'
import { DeleteProductButton } from '@/components/stocks/delete-product-button'
import { EditProductButton } from '@/components/stocks/edit-product-button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'

export interface InventoryProduct {
  id: string
  name: string
  description: string | null
  price: number
  stock: number
  image_url: string | null
}

type StatusFilter = 'all' | 'healthy' | 'low' | 'out'
type SortMode = 'recent' | 'stock-asc' | 'stock-desc' | 'price-desc'

/**
 * Tableau d'inventaire professionnel inspiré de Shopify Inventory & Square Retail :
 * KPIs synthétiques, filtres par statut, recherche instantanée et ajustement inline +/-.
 */
export function InventoryManager({ initialProducts }: { initialProducts: InventoryProduct[] }) {
  const router = useRouter()
  const { currency } = useCurrency()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [sortMode, setSortMode] = useState<SortMode>('recent')
  const [showAddForm, setShowAddForm] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  // Statistiques globales d'inventaire
  const stats = useMemo(() => {
    const totalSkus = initialProducts.length
    const totalUnits = initialProducts.reduce((sum, p) => sum + p.stock, 0)
    const totalValue = initialProducts.reduce((sum, p) => sum + p.price * p.stock, 0)
    const outCount = initialProducts.filter((p) => p.stock === 0).length
    const lowCount = initialProducts.filter(
      (p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
    ).length
    const healthyCount = initialProducts.filter((p) => p.stock > LOW_STOCK_THRESHOLD).length
    return { totalSkus, totalUnits, totalValue, outCount, lowCount, healthyCount }
  }, [initialProducts])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = initialProducts.filter((p) => {
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)

      let matchStatus = true
      if (statusFilter === 'out') matchStatus = p.stock === 0
      else if (statusFilter === 'low') matchStatus = p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
      else if (statusFilter === 'healthy') matchStatus = p.stock > LOW_STOCK_THRESHOLD

      return matchQuery && matchStatus
    })

    if (sortMode === 'stock-asc') return [...list].sort((a, b) => a.stock - b.stock)
    if (sortMode === 'stock-desc') return [...list].sort((a, b) => b.stock - a.stock)
    if (sortMode === 'price-desc') return [...list].sort((a, b) => b.price - a.price)
    return list
  }, [initialProducts, query, statusFilter, sortMode])

  function handleInlineStockChange(product: InventoryProduct, delta: number) {
    const nextStock = Math.max(0, product.stock + delta)
    if (nextStock === product.stock) return

    setUpdatingId(product.id)
    startTransition(async () => {
      const res = await adjustProductStockAction(product.id, nextStock)
      setUpdatingId(null)
      if (res.success) {
        setFlashId(product.id)
        setTimeout(() => setFlashId((cur) => (cur === product.id ? null : cur)), 900)
        router.refresh()
      }
    })
  }

  const filterChips: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'Tous', count: stats.totalSkus },
    { id: 'healthy', label: 'Stock sain', count: stats.healthyCount },
    { id: 'low', label: `Stock faible (≤ ${LOW_STOCK_THRESHOLD})`, count: stats.lowCount },
    { id: 'out', label: 'Rupture', count: stats.outCount },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* 1. MINI-KPIS INVENTAIRE */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Références actives</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.totalSkus}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Package className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Unités disponibles</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.totalUnits}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Boxes className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Valorisation du stock</p>
              <p className="mt-1.5 text-2xl font-semibold text-primary tabular-nums">
                {formatPrice(stats.totalValue, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <TrendingUp className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Alertes réassort</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.outCount + stats.lowCount}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {stats.outCount} rupture(s) • {stats.lowCount} faible(s)
              </p>
            </div>
            <div
              className={`flex size-10 items-center justify-center rounded-xl ${
                stats.outCount + stats.lowCount > 0
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {stats.outCount + stats.lowCount > 0 ? (
                <AlertTriangle className="size-5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-5" aria-hidden="true" />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. BARRE D'OUTILS (RECHERCHE, TRI, BOUTON AJOUT) */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un produit ou une description..."
              className="h-10 rounded-xl bg-background pl-10 pr-9"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Effacer la recherche"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="stocks-sort" className="sr-only">
              Trier l&apos;inventaire
            </label>
            <select
              id="stocks-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary sm:text-sm"
            >
              <option value="recent">Plus récents</option>
              <option value="stock-asc">Stock croissant</option>
              <option value="stock-desc">Stock décroissant</option>
              <option value="price-desc">Prix décroissant</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 sm:text-sm"
            >
              {showAddForm ? <X className="size-4" /> : <PackagePlus className="size-4" />}
              {showAddForm ? 'Fermer le formulaire' : 'Nouveau produit'}
            </button>
          </div>
        </div>

        {/* Filtres par statut */}
        <div
          role="tablist"
          aria-label="Filtrer par état du stock"
          className="flex flex-wrap items-center gap-2"
        >
          {filterChips.map((chip) => {
            const active = statusFilter === chip.id
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(chip.id)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'border border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* FORMULAIRE D'AJOUT RAPIDE DÉPLIABLE */}
      {showAddForm ? <AddProductForm /> : null}

      {/* 3. TABLEAU D'INVENTAIRE AVEC AJUSTEMENT INLINE */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b border-border bg-muted/60 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <tr>
                <th className="w-16 px-4 py-3.5">Aperçu</th>
                <th className="px-4 py-3.5">Produit</th>
                <th className="px-4 py-3.5 text-right">Prix unitaire</th>
                <th className="px-4 py-3.5">Statut</th>
                <th className="px-4 py-3.5 text-center">Ajustement rapide</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    {initialProducts.length === 0
                      ? "Aucun produit dans l'inventaire. Cliquez sur « Nouveau produit » pour commencer."
                      : 'Aucun produit ne correspond à vos filtres.'}
                  </td>
                </tr>
              ) : (
                filtered.map((product) => {
                  const isOut = product.stock === 0
                  const isLow = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD
                  const isBusy = updatingId === product.id
                  const isFlashed = flashId === product.id

                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        isFlashed
                          ? 'bg-emerald-500/10'
                          : isOut
                            ? 'bg-destructive/5 hover:bg-destructive/10'
                            : 'hover:bg-muted/30'
                      }`}
                    >
                      <td className="px-4 py-3">
                        {product.image_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="size-11 rounded-xl border border-border object-cover"
                          />
                        ) : (
                          <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-[10px] font-medium text-muted-foreground">
                            N/A
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{product.name}</p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {product.description || 'Sans description'}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-right font-semibold text-foreground tabular-nums">
                        {formatPrice(product.price, currency)}
                      </td>

                      <td className="px-4 py-3">
                        {isOut ? (
                          <Badge variant="destructive">Rupture</Badge>
                        ) : isLow ? (
                          <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300">
                            Stock faible
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                            En stock
                          </Badge>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="mx-auto flex w-fit items-center gap-1 rounded-xl border border-border bg-background p-1">
                          <button
                            type="button"
                            disabled={isBusy || product.stock === 0}
                            onClick={() => handleInlineStockChange(product, -1)}
                            aria-label={`Retirer 1 du stock de ${product.name}`}
                            className="flex size-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="min-w-10 text-center text-sm font-bold tabular-nums">
                            {product.stock}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleInlineStockChange(product, 1)}
                            aria-label={`Ajouter 1 au stock de ${product.name}`}
                            className="flex size-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <EditProductButton product={product} />
                          <DeleteProductButton id={product.id} />
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
