'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  Check,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  TrendingUp,
  X,
} from 'lucide-react'
import { useCurrency } from '@/components/currency-context'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatPrice } from '@/lib/data'

export interface HistorySaleItem {
  id?: string
  name?: string
  price?: number
  quantity?: number
  qty?: number
}

export interface HistorySale {
  id: string
  date: string
  total: number
  items: HistorySaleItem[]
  source?: 'Caisse / Boutique' | 'WhatsApp'
}

type PeriodFilter = 'all' | 'today' | 'week' | 'month' | 'year'

const PERIOD_TABS: Array<{ id: PeriodFilter; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'today', label: "Aujourd'hui" },
  { id: 'week', label: '7 derniers jours' },
  { id: 'month', label: 'Ce mois' },
  { id: 'year', label: 'Cette année' },
]

function getItemQty(item: HistorySaleItem): number {
  return Number(item.quantity ?? item.qty ?? 0)
}

function getSaleTotalQty(sale: HistorySale): number {
  return sale.items.reduce((sum, item) => sum + getItemQty(item), 0)
}

/**
 * Registre des transactions et visionneuse de reçus inspiré de Shopify POS & Square Retail.
 */
export function SalesHistoryClient({ initialSales }: { initialSales: HistorySale[] }) {
  const { currency } = useCurrency()

  const [sales, setSales] = useState<HistorySale[]>(initialSales)
  const [searchTerm, setSearchTerm] = useState('')
  const [period, setPeriod] = useState<PeriodFilter>('all')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSale, setSelectedSale] = useState<HistorySale | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    setSales(initialSales)
  }, [initialSales])

  // Fermer le tiroir avec la touche Escape
  useEffect(() => {
    if (!selectedSale) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSale(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedSale])

  const filteredSales = useMemo(() => {
    const now = new Date()
    const todayStr = now.toISOString().split('T')[0]
    const sevenDaysAgo = new Date(now)
    sevenDaysAgo.setDate(now.getDate() - 7)
    sevenDaysAgo.setHours(0, 0, 0, 0)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfYear = new Date(now.getFullYear(), 0, 1)

    const q = searchTerm.trim().toLowerCase()

    return sales.filter((sale) => {
      const saleDate = new Date(sale.date)
      const saleDayStr = sale.date.split('T')[0]

      if (selectedDate && saleDayStr !== selectedDate) return false

      if (!selectedDate && period !== 'all') {
        if (period === 'today' && saleDayStr !== todayStr) return false
        if (period === 'week' && saleDate < sevenDaysAgo) return false
        if (period === 'month' && saleDate < startOfMonth) return false
        if (period === 'year' && saleDate < startOfYear) return false
      }

      if (!q) return true

      const matchId = sale.id.toLowerCase().includes(q)
      const matchItem = sale.items.some((item) =>
        (item.name || '').toLowerCase().includes(q)
      )
      return matchId || matchItem
    })
  }, [sales, searchTerm, period, selectedDate])

  const metrics = useMemo(() => {
    const count = filteredSales.length
    const revenue = filteredSales.reduce((sum, s) => sum + Number(s.total || 0), 0)
    const units = filteredSales.reduce((sum, s) => sum + getSaleTotalQty(s), 0)
    const average = count > 0 ? Math.round(revenue / count) : 0
    return { count, revenue, units, average }
  }, [filteredSales])

  function handleExportCsv() {
    if (filteredSales.length === 0) return

    const headers = [
      'Numero Recu',
      'Date ISO',
      'Articles',
      'Quantite Totale',
      'Montant Base',
      'Devise Affichee',
    ]

    const escapeCsv = (val: string | number) => {
      const str = String(val).replace(/"/g, '""')
      return `"${str}"`
    }

    const rows = filteredSales.map((sale) => {
      const itemsSummary = sale.items
        .map((it) => `${getItemQty(it)}x ${it.name || 'Article'}`)
        .join(' | ')
      return [
        escapeCsv(sale.id),
        escapeCsv(new Date(sale.date).toISOString().replace('T', ' ').slice(0, 19)),
        escapeCsv(itemsSummary),
        getSaleTotalQty(sale),
        sale.total,
        escapeCsv(currency),
      ].join(',')
    })

    // BOM UTF-8 pour une ouverture sans erreur d'accents dans Excel
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `maison-bass-ventes-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleCopyReceipt(sale: HistorySale) {
    const lines = [
      `MAISON B.A.S.S. — Reçu #${sale.id.slice(-8).toUpperCase()}`,
      `Date : ${new Date(sale.date).toLocaleString('fr-FR')}`,
      ...sale.items.map(
        (it) =>
          `- ${getItemQty(it)}x ${it.name || 'Article'} (${formatPrice(Number(it.price || 0) * getItemQty(it), currency)})`
      ),
      `Total payé : ${formatPrice(sale.total, currency)}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(lines)
      setCopiedId(sale.id)
      setTimeout(() => setCopiedId((cur) => (cur === sale.id ? null : cur)), 2000)
    } catch {
      // Presse-papiers non disponible
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 1. KPIS DE SYNTHÈSE SUR LA PÉRIODE FILTRÉE */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 print:hidden">
        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Recettes filtrées</p>
              <p className="mt-1.5 text-2xl font-semibold text-primary tabular-nums">
                {formatPrice(metrics.revenue, currency)}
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
              <p className="text-xs font-medium text-muted-foreground">Tickets enregistrés</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {metrics.count}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Receipt className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Articles vendus</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {metrics.units}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <ShoppingBag className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Panier moyen</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {formatPrice(metrics.average, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Calendar className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. BARRE DE CONTRÔLE : RECHERCHE, PÉRIODE, DATE & EXPORT CSV */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm print:hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              placeholder="Rechercher par N° de reçu ou nom de produit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 rounded-xl bg-background pl-10 pr-9"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Effacer la recherche"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5">
              <Calendar className="size-4 text-muted-foreground" aria-hidden="true" />
              <input
                type="date"
                aria-label="Filtrer par date exacte"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-medium text-foreground outline-none sm:text-sm"
              />
              {selectedDate ? (
                <button
                  type="button"
                  onClick={() => setSelectedDate('')}
                  aria-label="Effacer la date"
                  className="rounded-full p-0.5 text-muted-foreground hover:bg-muted"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredSales.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50 sm:text-sm"
            >
              <Download className="size-4 text-primary" aria-hidden="true" />
              Exporter CSV
            </button>
          </div>
        </div>

        {/* Onglets de période */}
        <div
          role="tablist"
          aria-label="Filtrer par période"
          className="flex flex-wrap items-center gap-2"
        >
          {PERIOD_TABS.map((tab) => {
            const active = !selectedDate && period === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedDate('')
                  setPeriod(tab.id)
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'border border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* 3. REGISTRE DES TRANSACTIONS */}
      <Card className="border-border print:hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Registre des ventes</CardTitle>
            <CardDescription>
              {filteredSales.length} transaction{filteredSales.length > 1 ? 's' : ''} affichée
              {filteredSales.length > 1 ? 's' : ''}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          {filteredSales.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-14 text-center">
              <Receipt className="size-10 text-muted-foreground/30" aria-hidden="true" />
              <p className="mt-3 text-base font-medium text-foreground">
                Aucune vente correspondante
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Essayez une autre période ou effacez vos critères de recherche.
              </p>
            </div>
          ) : (
            <>
              {/* VUE MOBILE */}
              <div className="grid grid-cols-1 gap-3.5 md:hidden">
                {filteredSales.map((sale) => {
                  const qty = getSaleTotalQty(sale)
                  return (
                    <div
                      key={sale.id}
                      onClick={() => setSelectedSale(sale)}
                      className="cursor-pointer rounded-2xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
                    >
                      <div className="flex items-start justify-between border-b border-border pb-3">
                        <div>
                          <span className="font-mono text-xs font-semibold text-primary">
                            #{sale.id.slice(-8).toUpperCase()}
                          </span>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {new Date(sale.date).toLocaleString('fr-FR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-foreground tabular-nums">
                            {formatPrice(sale.total, currency)}
                          </p>
                          <Badge className="mt-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            Encaissée
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground">{qty} art.</span> —{' '}
                          {sale.items.map((i) => i.name || 'Article').join(', ')}
                        </p>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                          Reçu
                          <ChevronRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* VUE DESKTOP */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>N° Reçu</TableHead>
                      <TableHead>Date &amp; Heure</TableHead>
                      <TableHead>Détail des articles</TableHead>
                      <TableHead className="text-center">Statut</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSales.map((sale) => {
                      const active = selectedSale?.id === sale.id
                      const qty = getSaleTotalQty(sale)
                      return (
                        <TableRow
                          key={sale.id}
                          onClick={() => setSelectedSale(sale)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-accent/60' : 'hover:bg-muted/40'
                          }`}
                        >
                          <TableCell className="font-mono text-xs font-semibold text-primary">
                            #{sale.id.slice(-8).toUpperCase()}
                          </TableCell>
                          <TableCell className="text-sm text-foreground tabular-nums">
                            {new Date(sale.date).toLocaleString('fr-FR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </TableCell>
                          <TableCell>
                            <span className="font-medium text-foreground">
                              {qty} article{qty > 1 ? 's' : ''}
                            </span>
                            <p className="max-w-xs truncate text-xs text-muted-foreground">
                              {sale.items.map((i) => `${getItemQty(i)}x ${i.name || 'Article'}`).join(', ')}
                            </p>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300">
                              Payé
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground tabular-nums">
                            {formatPrice(sale.total, currency)}
                          </TableCell>
                          <TableCell className="text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedSale(sale)
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                            >
                              <Eye className="size-3.5 text-primary" aria-hidden="true" />
                              Reçu
                            </button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 4. TIROIR LATÉRAL DE REÇU (SLIDE-OVER DRAWER + VERSION IMPRIMABLE) */}
      {selectedSale ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs print:static print:block print:bg-transparent print:backdrop-blur-none"
          onClick={() => setSelectedSale(null)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-drawer-title"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-border bg-background shadow-2xl print:h-auto print:max-w-none print:border-none print:shadow-none"
          >
            {/* En-tête du tiroir */}
            <div className="flex items-center justify-between border-b border-border px-6 py-4 print:hidden">
              <div>
                <h3 id="receipt-drawer-title" className="text-base font-semibold text-foreground">
                  Reçu #{selectedSale.id.slice(-8).toUpperCase()}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {new Date(selectedSale.date).toLocaleString('fr-FR', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                aria-label="Fermer le reçu"
                className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Ticket imprimable */}
            <div className="flex-1 overflow-y-auto p-6 print:overflow-visible print:p-0">
              <div className="mx-auto max-w-sm rounded-2xl border border-border bg-white p-6 font-mono text-sm text-black shadow-xs print:max-w-none print:border-none print:shadow-none">
                <div className="border-b border-dashed border-gray-300 pb-4 text-center">
                  <div className="mx-auto mb-2 flex size-10 items-center justify-center rounded-xl bg-slate-900 font-sans text-xs font-bold tracking-wider text-white">
                    MBS
                  </div>
                  <h2 className="text-lg font-bold tracking-wider">MAISON B.A.S.S.</h2>
                  <p className="text-xs text-gray-500">Bazin Riche, Maillots &amp; Mode</p>
                  <p className="mt-2 text-xs text-gray-700">
                    Date : {new Date(selectedSale.date).toLocaleString('fr-FR')}
                  </p>
                  <p className="text-xs text-gray-700">
                    Reçu N° : #{selectedSale.id.slice(-8).toUpperCase()}
                  </p>
                </div>

                <table className="my-4 w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-300 text-gray-600">
                      <th className="py-1.5">Article</th>
                      <th className="py-1.5 text-right">P.U</th>
                      <th className="py-1.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSale.items.map((item, idx) => {
                      const q = getItemQty(item)
                      const pu = Number(item.price || 0)
                      return (
                        <tr key={idx} className="border-b border-dashed border-gray-200">
                          <td className="py-2 pr-2">
                            {q} × {item.name || 'Article'}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {formatPrice(pu, currency)}
                          </td>
                          <td className="py-2 text-right font-semibold tabular-nums">
                            {formatPrice(pu * q, currency)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                <div className="flex items-center justify-between border-t border-gray-300 pt-3 text-base font-bold">
                  <span>TOTAL PAYÉ</span>
                  <span className="tabular-nums">{formatPrice(selectedSale.total, currency)}</span>
                </div>

                <div className="mt-8 flex items-end justify-between border-t border-dashed border-gray-300 pt-4 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-gray-800">Maison B.A.S.S.</p>
                    <p className="text-[10px] italic text-gray-500">
                      Merci pour votre confiance !
                    </p>
                  </div>
                  <div className="text-center">
                    <div className="border-b-2 border-gray-400 px-5 pb-1 font-serif text-lg font-bold tracking-widest text-gray-900 italic">
                      MBS
                    </div>
                    <p className="mt-1 text-[9px] font-medium tracking-widest text-gray-500 uppercase">
                      Signature &amp; Cachet
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Barre d'actions du tiroir */}
            <div className="flex flex-col gap-2.5 border-t border-border bg-card p-5 print:hidden">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  <Printer className="size-4" aria-hidden="true" />
                  Imprimer le reçu
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyReceipt(selectedSale)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {copiedId === selectedSale.id ? (
                    <>
                      <Check className="size-4 text-emerald-600" aria-hidden="true" />
                      Copié
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" aria-hidden="true" />
                      Copier
                    </>
                  )}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
