'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  History,
  Minus,
  Package,
  PackageCheck,
  PackagePlus,
  Plus,
  Search,
  Send,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react'
import { adjustProductStockAction } from '@/app/actions/product'
import {
  cancelStockTransferAction,
  createStockTransferAction,
  receiveStockTransferAction,
} from '@/app/actions/transfers'
import { useCurrency } from '@/components/currency-context'
import { AddProductForm } from '@/components/stocks/dd-product-form'
import { DeleteProductButton } from '@/components/stocks/delete-product-button'
import { EditProductButton } from '@/components/stocks/edit-product-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { type BranchName, type ProductVariant } from '@/lib/catalog'
import { formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'

export interface InventoryProduct {
  id: string
  name: string
  description: string | null
  category: string
  price: number
  purchasePrice: number | null
  stock: number
  stockDakar: number
  stockNouakchott: number
  stockTransit: number
  variants: ProductVariant[]
  isPreorder?: boolean
  preorderEndDate?: string | null
  allowCustomTailoring?: boolean
  tailoringSurcharge?: number
  bundleProductIds?: string[]
  bundleDiscountPercent?: number
  image_url: string | null
}

export interface InventoryMovement {
  id: string
  type: 'IN' | 'OUT'
  quantity: number
  reason: string
  productName: string
  createdAt: string
}

export interface InventoryTransfer {
  id: string
  productId: string
  productName: string
  fromBranch: string
  toBranch: string
  quantity: number
  status: 'IN_TRANSIT' | 'RECEIVED' | 'CANCELLED'
  note: string | null
  createdBy: string | null
  receivedBy: string | null
  createdAt: string
  receivedAt: string | null
}

type StatusFilter = 'all' | 'healthy' | 'low' | 'out'
type SortMode = 'recent' | 'stock-asc' | 'stock-desc' | 'price-desc'
type ViewTab = 'catalog' | 'transfers' | 'movements'

export function InventoryManager({
  initialProducts,
  initialMovements = [],
  initialTransfers = [],
  isAdmin = false,
}: {
  initialProducts: InventoryProduct[]
  initialMovements?: InventoryMovement[]
  initialTransfers?: InventoryTransfer[]
  isAdmin?: boolean
}) {
  const router = useRouter()
  const { currency } = useCurrency()

  const [activeTab, setActiveTab] = useState<ViewTab>('catalog')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('Toutes')
  const [sortMode, setSortMode] = useState<SortMode>('recent')
  const [showAddForm, setShowAddForm] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<Record<string, string>>(
    {}
  )

  // Transferts inter-boutiques
  const [transferProductId, setTransferProductId] = useState(initialProducts[0]?.id || '')
  const [fromBranch, setFromBranch] = useState<BranchName>('Dakar')
  const [transferQty, setTransferQty] = useState('2')
  const [transferNote, setTransferNote] = useState('')
  const [transferFeedback, setTransferFeedback] = useState<{
    type: 'ok' | 'err'
    text: string
  } | null>(null)

  const [isPending, startTransition] = useTransition()

  const inTransitCount = useMemo(
    () => initialTransfers.filter((t) => t.status === 'IN_TRANSIT').length,
    [initialTransfers]
  )

  const categoryOptions = useMemo(() => {
    const unique = Array.from(new Set(initialProducts.map((p) => p.category))).filter(Boolean)
    return ['Toutes', ...unique]
  }, [initialProducts])

  const stats = useMemo(() => {
    const totalSkus = initialProducts.length
    const totalUnits = initialProducts.reduce((sum, p) => sum + p.stock, 0)
    const dakarUnits = initialProducts.reduce((sum, p) => sum + p.stockDakar, 0)
    const nkcUnits = initialProducts.reduce((sum, p) => sum + p.stockNouakchott, 0)
    const transitUnits = initialProducts.reduce((sum, p) => sum + p.stockTransit, 0)
    const totalValue = initialProducts.reduce((sum, p) => sum + p.price * p.stock, 0)
    const totalPotentialProfit = isAdmin
      ? initialProducts.reduce(
          (sum, p) =>
            p.purchasePrice != null ? sum + (p.price - p.purchasePrice) * p.stock : sum,
          0
        )
      : 0
    const outCount = initialProducts.filter((p) => p.stock === 0).length
    const lowCount = initialProducts.filter(
      (p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
    ).length
    const healthyCount = initialProducts.filter((p) => p.stock > LOW_STOCK_THRESHOLD).length
    return {
      totalSkus,
      totalUnits,
      dakarUnits,
      nkcUnits,
      transitUnits,
      totalValue,
      totalPotentialProfit,
      outCount,
      lowCount,
      healthyCount,
    }
  }, [initialProducts, isAdmin])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = initialProducts.filter((p) => {
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)

      const matchCat = categoryFilter === 'Toutes' || p.category === categoryFilter

      let matchStatus = true
      if (statusFilter === 'out') matchStatus = p.stock === 0
      else if (statusFilter === 'low') matchStatus = p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
      else if (statusFilter === 'healthy') matchStatus = p.stock > LOW_STOCK_THRESHOLD

      return matchQuery && matchCat && matchStatus
    })

    if (sortMode === 'stock-asc') return [...list].sort((a, b) => a.stock - b.stock)
    if (sortMode === 'stock-desc') return [...list].sort((a, b) => b.stock - a.stock)
    if (sortMode === 'price-desc') return [...list].sort((a, b) => b.price - a.price)
    return list
  }, [initialProducts, query, statusFilter, categoryFilter, sortMode])

  function getActiveVariant(product: InventoryProduct): ProductVariant | null {
    if (!product.variants || product.variants.length === 0) return null
    const chosen = selectedVariantByProduct[product.id]
    return product.variants.find((v) => v.label === chosen) ?? product.variants[0]
  }

  function handleInlineStockChange(product: InventoryProduct, delta: number) {
    const activeVariant = getActiveVariant(product)
    const currentValue = activeVariant ? activeVariant.stock : product.stock
    const nextStock = Math.max(0, currentValue + delta)
    if (nextStock === currentValue) return

    setUpdatingId(product.id)
    startTransition(async () => {
      const res = await adjustProductStockAction(
        product.id,
        nextStock,
        activeVariant?.label
      )
      setUpdatingId(null)
      if (res.success) {
        setFlashId(product.id)
        setTimeout(() => setFlashId((cur) => (cur === product.id ? null : cur)), 900)
        router.refresh()
      }
    })
  }

  function handleCreateTransfer(e: React.FormEvent) {
    e.preventDefault()
    setTransferFeedback(null)
    const toBranch: BranchName = fromBranch === 'Dakar' ? 'Nouakchott' : 'Dakar'

    startTransition(async () => {
      const res = await createStockTransferAction({
        productId: transferProductId,
        fromBranch,
        toBranch,
        quantity: Number(transferQty),
        note: transferNote,
      })
      if (res.success) {
        setTransferFeedback({
          type: 'ok',
          text: `Transfert ${fromBranch} → ${toBranch} expédié (En transit).`,
        })
        setTransferNote('')
        router.refresh()
      } else {
        setTransferFeedback({
          type: 'err',
          text: res.error || 'Impossible de créer le transfert.',
        })
      }
    })
  }

  function handleTransferDecision(id: string, action: 'receive' | 'cancel') {
    setTransferFeedback(null)
    startTransition(async () => {
      const res =
        action === 'receive'
          ? await receiveStockTransferAction(id)
          : await cancelStockTransferAction(id)
      if (!res.success) {
        setTransferFeedback({
          type: 'err',
          text: res.error || 'Action impossible.',
        })
      } else {
        router.refresh()
      }
    })
  }

  const catalogCandidates = useMemo(
    () => initialProducts.map((p) => ({ id: p.id, name: p.name })),
    [initialProducts]
  )

  const filterChips: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'Tous', count: stats.totalSkus },
    { id: 'healthy', label: 'Stock sain', count: stats.healthyCount },
    { id: 'low', label: `Stock faible (≤ ${LOW_STOCK_THRESHOLD})`, count: stats.lowCount },
    { id: 'out', label: 'Rupture', count: stats.outCount },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* 1. MINI-KPIS MULTI-BOUTIQUES */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Répartition Dakar / NKC</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.dakarUnits} / {stats.nkcUnits}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {stats.transitUnits > 0
                  ? `${stats.transitUnits} en transit • ${stats.totalUnits} dispo`
                  : `${stats.totalUnits} unité(s) disponibles`}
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
              <p className="text-xs font-medium text-muted-foreground">Valorisation vente</p>
              <p className="mt-1.5 text-2xl font-semibold text-primary tabular-nums">
                {formatPrice(stats.totalValue, currency)}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{stats.totalSkus} référence(s)</p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Boxes className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        {isAdmin ? (
          <Card className="border-border">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Marge latente stock</p>
                <p className="mt-1.5 text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatPrice(stats.totalPotentialProfit, currency)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">Bénéfice estimé à écouler</p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="size-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Unités en stock</p>
                <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                  {stats.totalUnits}
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                <TrendingUp className="size-5" aria-hidden="true" />
              </div>
            </CardContent>
          </Card>
        )}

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

      {/* BASCULE CATALOGUE / TRANSFERTS / MOUVEMENTS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Vue d'inventaire"
          className="inline-flex flex-wrap rounded-xl border border-border bg-muted/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'catalog'}
            onClick={() => setActiveTab('catalog')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              activeTab === 'catalog'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Package className="size-4 text-primary" aria-hidden="true" />
            Catalogue ({initialProducts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'transfers'}
            onClick={() => setActiveTab('transfers')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              activeTab === 'transfers'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ArrowLeftRight className="size-4 text-primary" aria-hidden="true" />
            <span>Transferts Dakar ↔ Nouakchott</span>
            {inTransitCount > 0 ? (
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-white">
                {inTransitCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'movements'}
            onClick={() => setActiveTab('movements')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              activeTab === 'movements'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <History className="size-4 text-primary" aria-hidden="true" />
            Mouvements ({initialMovements.length})
          </button>
        </div>
      </div>

      {activeTab === 'transfers' ? (
        <div className="space-y-6">
          {/* FORMULAIRE NOUVEAU TRANSFERT */}
          <Card className="border-border">
            <CardContent className="p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Send className="size-4 text-primary" aria-hidden="true" />
                Expédier un transfert inter-boutiques
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Les unités sortent immédiatement de la boutique source vers « En transit » jusqu&apos;à confirmation de réception à destination.
              </p>

              <form onSubmit={handleCreateTransfer} className="mt-4 grid gap-3 sm:grid-cols-4">
                <select
                  value={transferProductId}
                  onChange={(e) => setTransferProductId(e.target.value)}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-medium outline-none focus:border-primary"
                  required
                >
                  {initialProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (DKR: {p.stockDakar} | NKC: {p.stockNouakchott})
                    </option>
                  ))}
                </select>

                <select
                  value={fromBranch}
                  onChange={(e) => setFromBranch(e.target.value as BranchName)}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-xs font-semibold outline-none focus:border-primary"
                >
                  <option value="Dakar">De Dakar → Nouakchott</option>
                  <option value="Nouakchott">De Nouakchott → Dakar</option>
                </select>

                <Input
                  type="number"
                  min="1"
                  required
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  placeholder="Quantité"
                />

                <div className="flex gap-2">
                  <Input
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="Colis / chauffeur (opt.)"
                  />
                  <Button type="submit" disabled={isPending} className="shrink-0 rounded-xl">
                    Expédier
                  </Button>
                </div>
              </form>

              {transferFeedback ? (
                <p
                  className={`mt-3 text-xs font-medium ${
                    transferFeedback.type === 'ok'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-destructive'
                  }`}
                >
                  {transferFeedback.text}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {/* HISTORIQUE TRANSFERTS */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/60 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Article</th>
                    <th className="px-4 py-3.5">Trajet</th>
                    <th className="px-4 py-3.5 text-center">Qté</th>
                    <th className="px-4 py-3.5">Statut</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {initialTransfers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                        Aucun transfert inter-boutiques enregistré pour le moment.
                      </td>
                    </tr>
                  ) : (
                    initialTransfers.map((tr) => (
                      <tr key={tr.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                          {new Date(tr.createdAt).toLocaleString('fr-FR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-foreground">{tr.productName}</p>
                          {tr.note ? (
                            <p className="text-xs text-muted-foreground">{tr.note}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-foreground">
                          {tr.fromBranch} → {tr.toBranch}
                        </td>
                        <td className="px-4 py-3 text-center font-bold tabular-nums">
                          {tr.quantity}
                        </td>
                        <td className="px-4 py-3">
                          {tr.status === 'IN_TRANSIT' ? (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              En transit
                            </Badge>
                          ) : tr.status === 'RECEIVED' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Réceptionné
                            </Badge>
                          ) : (
                            <Badge variant="destructive">Annulé</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {tr.status === 'IN_TRANSIT' ? (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleTransferDecision(tr.id, 'receive')}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                <PackageCheck className="size-3.5" aria-hidden="true" />
                                Réceptionner
                              </button>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleTransferDecision(tr.id, 'cancel')}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-destructive/30 px-2.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                              >
                                <XCircle className="size-3.5" aria-hidden="true" />
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {tr.receivedBy || tr.createdBy || 'Traité'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === 'movements' ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/60 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Produit</th>
                  <th className="px-4 py-3.5 text-center">Quantité</th>
                  <th className="px-4 py-3.5">Motif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {initialMovements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                      Aucun mouvement enregistré pour le moment.
                    </td>
                  </tr>
                ) : (
                  initialMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                        {new Date(mov.createdAt).toLocaleString('fr-FR', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        {mov.type === 'IN' ? (
                          <Badge className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            <ArrowDownLeft className="size-3" aria-hidden="true" />
                            Entrée
                          </Badge>
                        ) : (
                          <Badge className="gap-1 bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            <ArrowUpRight className="size-3" aria-hidden="true" />
                            Sortie
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-foreground">{mov.productName}</td>
                      <td className="px-4 py-3 text-center font-bold tabular-nums">
                        {mov.type === 'IN' ? `+${mov.quantity}` : `-${mov.quantity}`}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{mov.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* 2. BARRE D'OUTILS */}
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
                  placeholder="Rechercher un produit, catégorie ou description..."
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
                <label htmlFor="stocks-category" className="sr-only">
                  Filtrer par catégorie
                </label>
                <select
                  id="stocks-category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary sm:text-sm"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      Catégorie : {cat}
                    </option>
                  ))}
                </select>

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

          {showAddForm ? (
            <AddProductForm isAdmin={isAdmin} catalogCandidates={catalogCandidates} />
          ) : null}

          {/* 3. TABLEAU D'INVENTAIRE */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 border-b border-border bg-muted/60 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  <tr>
                    <th className="w-16 px-4 py-3.5">Aperçu</th>
                    <th className="px-4 py-3.5">Produit &amp; Boutiques</th>
                    <th className="px-4 py-3.5 text-right">Prix vente</th>
                    {isAdmin ? <th className="px-4 py-3.5 text-right">Coût / Marge</th> : null}
                    <th className="px-4 py-3.5">Statut</th>
                    <th className="px-4 py-3.5 text-center">Ajustement rapide</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isAdmin ? 7 : 6}
                        className="px-4 py-12 text-center text-muted-foreground"
                      >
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
                      const activeVar = getActiveVariant(product)
                      const inlineStockVal = activeVar ? activeVar.stock : product.stock
                      const unitMargin =
                        isAdmin && product.purchasePrice != null
                          ? product.price - product.purchasePrice
                          : null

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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-foreground">{product.name}</p>
                              <Badge variant="secondary" className="text-[10px]">
                                {product.category}
                              </Badge>
                              {product.isPreorder ? (
                                <Badge className="bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-300">
                                  Drop
                                </Badge>
                              ) : null}
                              {product.allowCustomTailoring ? (
                                <Badge className="bg-primary/15 text-[10px] text-primary">
                                  Sur-mesure
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                              Dakar : <strong className="text-foreground">{product.stockDakar}</strong> •
                              Nouakchott :{' '}
                              <strong className="text-foreground">{product.stockNouakchott}</strong>
                              {product.stockTransit > 0 ? (
                                <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                                  • Transit : {product.stockTransit}
                                </span>
                              ) : null}
                            </p>
                            {product.variants.length > 0 ? (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {product.variants.map((v) => {
                                  const selected = activeVar?.label === v.label
                                  return (
                                    <button
                                      key={v.label}
                                      type="button"
                                      onClick={() =>
                                        setSelectedVariantByProduct((prev) => ({
                                          ...prev,
                                          [product.id]: v.label,
                                        }))
                                      }
                                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                        selected
                                          ? 'border-primary bg-primary text-primary-foreground'
                                          : v.stock === 0
                                            ? 'border-destructive/40 text-destructive'
                                            : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                                      }`}
                                    >
                                      {v.label}: {v.stock}
                                    </button>
                                  )
                                })}
                              </div>
                            ) : null}
                          </td>

                          <td className="px-4 py-3 text-right font-semibold text-foreground tabular-nums">
                            {formatPrice(product.price, currency)}
                          </td>

                          {isAdmin ? (
                            <td className="px-4 py-3 text-right text-xs tabular-nums">
                              {product.purchasePrice != null ? (
                                <div>
                                  <p className="text-muted-foreground">
                                    Achat : {formatPrice(product.purchasePrice, currency)}
                                  </p>
                                  <p
                                    className={`font-semibold ${
                                      (unitMargin ?? 0) >= 0
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-destructive'
                                    }`}
                                  >
                                    +{formatPrice(unitMargin ?? 0, currency)}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">Non défini</span>
                              )}
                            </td>
                          ) : null}

                          <td className="px-4 py-3">
                            {isOut ? (
                              <Badge variant="destructive">Rupture (0)</Badge>
                            ) : isLow ? (
                              <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300">
                                Faible ({product.stock})
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                                En stock ({product.stock})
                              </Badge>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex flex-col items-center gap-1">
                              <div className="flex w-fit items-center gap-1 rounded-xl border border-border bg-background p-1">
                                <button
                                  type="button"
                                  disabled={isBusy || inlineStockVal === 0}
                                  onClick={() => handleInlineStockChange(product, -1)}
                                  aria-label={`Retirer 1 du stock de ${product.name}`}
                                  className="flex size-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                                >
                                  <Minus className="size-3.5" />
                                </button>
                                <span className="min-w-10 text-center text-sm font-bold tabular-nums">
                                  {inlineStockVal}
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
                              {activeVar ? (
                                <span className="text-[10px] font-medium text-muted-foreground">
                                  Var. {activeVar.label}
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1">
                              <EditProductButton
                                product={product}
                                isAdmin={isAdmin}
                                catalogCandidates={catalogCandidates}
                              />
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
        </>
      )}
    </div>
  )
}
