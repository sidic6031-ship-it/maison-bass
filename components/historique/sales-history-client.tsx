'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Lock,
  MessageCircle,
  PackageCheck,
  Printer,
  Receipt,
  Ruler,
  Search,
  ShoppingBag,
  TrendingUp,
  Truck,
  X,
  XCircle,
} from 'lucide-react'
import { updateOrderStatusAction } from '@/app/actions/orders'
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
import { type TailoringMeasurements } from '@/lib/catalog'
import { formatPrice } from '@/lib/data'

export interface HistorySaleItem {
  id?: string
  name?: string
  variant?: string | null
  price?: number
  quantity?: number
  qty?: number
}

export interface HistorySale {
  id: string
  date: string
  total: number
  amountPaid?: number
  paymentStatus?: string
  paymentMethod: string
  source: 'Caisse' | 'En ligne'
  branch?: string
  cashierName?: string | null
  items: HistorySaleItem[]
}

export interface HistoryOrder {
  id: string
  orderNumber: string
  customerName: string
  customerPhone: string | null
  deliveryCity: string
  branch?: string
  currency: string
  paymentMethod: string
  paymentStatus?: string
  paymentReference?: string | null
  amountPaid?: number
  affiliateCode?: string | null
  tailoringDetails?: TailoringMeasurements | null
  status: 'PENDING' | 'CONFIRMED' | 'DELIVERED' | 'CANCELLED'
  saleId: string | null
  total: number
  items: HistorySaleItem[]
  createdAt: string
}

export interface HistoryRegisterSession {
  id: string
  branch: string
  openedBy: string
  closedBy: string | null
  openingFloat: number
  expectedCash: number
  expectedWave: number
  expectedOrangeMoney: number
  expectedBankily: number
  expectedCard: number
  countedCash: number | null
  cashVariance: number | null
  status: 'OPEN' | 'CLOSED'
  notes: string | null
  openedAt: string
  closedAt: string | null
}

type PeriodFilter = 'all' | 'today' | 'week' | 'month' | 'year'
type HistoryTab = 'sales' | 'orders' | 'sessions'

const PERIOD_TABS: Array<{ id: PeriodFilter; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'today', label: "Aujourd'hui" },
  { id: 'week', label: '7 derniers jours' },
  { id: 'month', label: 'Ce mois' },
  { id: 'year', label: 'Cette année' },
]

const CONFIRM_PAYMENT_OPTIONS = ['Wave', 'Orange Money', 'Bankily', 'Espèces', 'Carte']

function getItemQty(item: HistorySaleItem): number {
  return Number(item.quantity ?? item.qty ?? 0)
}

function getSaleTotalQty(items: HistorySaleItem[]): number {
  return items.reduce((sum, item) => sum + getItemQty(item), 0)
}

function PaymentBadge({ method }: { method: string }) {
  const m = method.toLowerCase()
  if (m.includes('wave')) {
    return (
      <Badge className="bg-sky-500/15 text-sky-700 hover:bg-sky-500/20 dark:text-sky-300">
        Wave
      </Badge>
    )
  }
  if (m.includes('orange')) {
    return (
      <Badge className="bg-orange-500/15 text-orange-700 hover:bg-orange-500/20 dark:text-orange-300">
        Orange Money
      </Badge>
    )
  }
  if (m.includes('bankily')) {
    return (
      <Badge className="bg-teal-500/15 text-teal-700 hover:bg-teal-500/20 dark:text-teal-300">
        Bankily
      </Badge>
    )
  }
  if (m.includes('carte')) {
    return (
      <Badge className="bg-violet-500/15 text-violet-700 hover:bg-violet-500/20 dark:text-violet-300">
        Carte
      </Badge>
    )
  }
  return <Badge variant="secondary">{method}</Badge>
}

export function SalesHistoryClient({
  initialSales,
  initialOrders = [],
  initialSessions = [],
}: {
  initialSales: HistorySale[]
  initialOrders?: HistoryOrder[]
  initialSessions?: HistoryRegisterSession[]
}) {
  const router = useRouter()
  const { currency } = useCurrency()
  const [isPendingOrder, startOrderTransition] = useTransition()

  const [activeTab, setActiveTab] = useState<HistoryTab>('sales')
  const [sales, setSales] = useState<HistorySale[]>(initialSales)
  const [orders, setOrders] = useState<HistoryOrder[]>(initialOrders)
  const [searchTerm, setSearchTerm] = useState('')
  const [period, setPeriod] = useState<PeriodFilter>('all')
  const [paymentFilter, setPaymentFilter] = useState<string>('Tous')
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSale, setSelectedSale] = useState<HistorySale | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [orderPaymentChoice, setOrderPaymentChoice] = useState<Record<string, string>>({})
  const [orderError, setOrderError] = useState('')

  useEffect(() => {
    setSales(initialSales)
  }, [initialSales])

  useEffect(() => {
    setOrders(initialOrders)
  }, [initialOrders])

  useEffect(() => {
    if (!selectedSale) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSale(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedSale])

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'PENDING').length,
    [orders]
  )

  const paymentOptions = useMemo(() => {
    const methods = Array.from(new Set(sales.map((s) => s.paymentMethod).filter(Boolean)))
    return ['Tous', ...methods]
  }, [sales])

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
      if (paymentFilter !== 'Tous' && sale.paymentMethod !== paymentFilter) return false

      if (!selectedDate && period !== 'all') {
        if (period === 'today' && saleDayStr !== todayStr) return false
        if (period === 'week' && saleDate < sevenDaysAgo) return false
        if (period === 'month' && saleDate < startOfMonth) return false
        if (period === 'year' && saleDate < startOfYear) return false
      }

      if (!q) return true

      const matchId = sale.id.toLowerCase().includes(q)
      const matchMethod = sale.paymentMethod.toLowerCase().includes(q)
      const matchItem = sale.items.some((item) => (item.name || '').toLowerCase().includes(q))
      return matchId || matchMethod || matchItem
    })
  }, [sales, searchTerm, period, selectedDate, paymentFilter])

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return orders.filter((o) => {
      if (!q) return true
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone ?? '').toLowerCase().includes(q) ||
        o.deliveryCity.toLowerCase().includes(q) ||
        o.items.some((it) => (it.name || '').toLowerCase().includes(q))
      )
    })
  }, [orders, searchTerm])

  const metrics = useMemo(() => {
    const count = filteredSales.length
    const revenue = filteredSales.reduce((sum, s) => sum + Number(s.total || 0), 0)
    const units = filteredSales.reduce((sum, s) => sum + getSaleTotalQty(s.items), 0)
    const average = count > 0 ? Math.round(revenue / count) : 0
    return { count, revenue, units, average }
  }, [filteredSales])

  function handleExportCsv() {
    if (filteredSales.length === 0) return

    const headers = [
      'Numero Recu',
      'Date ISO',
      'Canal',
      'Moyen de paiement',
      'Caissier / Client',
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
        .map(
          (it) =>
            `${getItemQty(it)}x ${it.name || 'Article'}${it.variant ? ` (${it.variant})` : ''}`
        )
        .join(' | ')
      return [
        escapeCsv(sale.id),
        escapeCsv(new Date(sale.date).toISOString().replace('T', ' ').slice(0, 19)),
        escapeCsv(sale.source),
        escapeCsv(sale.paymentMethod),
        escapeCsv(sale.cashierName || ''),
        escapeCsv(itemsSummary),
        getSaleTotalQty(sale.items),
        sale.total,
        escapeCsv(currency),
      ].join(',')
    })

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
      `Paiement : ${sale.paymentMethod} (${sale.source})`,
      ...sale.items.map(
        (it) =>
          `- ${getItemQty(it)}x ${it.name || 'Article'}${it.variant ? ` (${it.variant})` : ''} (${formatPrice(Number(it.price || 0) * getItemQty(it), currency)})`
      ),
      `Total payé : ${formatPrice(sale.total, currency)}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(lines)
      setCopiedId(sale.id)
      setTimeout(() => setCopiedId((cur) => (cur === sale.id ? null : cur)), 2000)
    } catch {
      // Ignore
    }
  }

  function handleOrderAction(
    orderId: string,
    status: 'CONFIRMED' | 'DELIVERED' | 'CANCELLED',
    method?: string
  ) {
    setOrderError('')
    startOrderTransition(async () => {
      const res = await updateOrderStatusAction(orderId, status, method)
      if (!res.success) {
        setOrderError(res.error || 'Action impossible sur cette commande.')
      } else {
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ONGLETS PRINCIPAUX : VENTES ENCAISSÉES VS COMMANDES BOUTIQUE */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div
          role="tablist"
          aria-label="Vue historique"
          className="inline-flex rounded-xl border border-border bg-muted/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sales'}
            onClick={() => setActiveTab('sales')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              activeTab === 'sales'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Receipt className="size-4 text-primary" aria-hidden="true" />
            Ventes encaissées ({sales.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            onClick={() => setActiveTab('orders')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              activeTab === 'orders'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Truck className="size-4 text-primary" aria-hidden="true" />
            <span>Commandes en ligne ({orders.length})</span>
            {pendingOrdersCount > 0 ? (
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-white">
                {pendingOrdersCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sessions'}
            onClick={() => setActiveTab('sessions')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
              activeTab === 'sessions'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Lock className="size-4 text-primary" aria-hidden="true" />
            <span>Clôtures de caisse ({initialSessions.length})</span>
          </button>
        </div>
      </div>

      {/* 1. KPIS DE SYNTHÈSE SUR LA PÉRIODE FILTRÉE */}
      {activeTab === 'sales' ? (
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
      ) : null}

      {/* 2. BARRE DE CONTRÔLE */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm print:hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="text"
              placeholder={
                activeTab === 'sales'
                  ? 'Rechercher par reçu, produit ou mode de paiement...'
                  : 'Rechercher par N° #MBS-..., nom client, téléphone ou ville...'
              }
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

          {activeTab === 'sales' ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filtrer par mode de paiement"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary sm:text-sm"
              >
                {paymentOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    Paiement : {opt}
                  </option>
                ))}
              </select>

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
          ) : null}
        </div>

        {activeTab === 'sales' ? (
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
        ) : null}
      </div>

      {/* 3. CONTENU SELON ONGLET */}
      {activeTab === 'sessions' ? (
        <Card className="border-border print:hidden">
          <CardHeader>
            <CardTitle className="text-base">Journal des caisses (Fond de caisse &amp; Clôtures)</CardTitle>
            <CardDescription>
              Suivi des ouvertures et clôtures par boutique (Dakar / Nouakchott) avec contrôle d&apos;écart espèces.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {initialSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-14 text-center">
                <Lock className="size-10 text-muted-foreground/30" aria-hidden="true" />
                <p className="mt-3 text-base font-medium text-foreground">
                  Aucune session de caisse enregistrée
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ouvrez un fond de caisse depuis la page /caisse pour démarrer le suivi.
                </p>
              </div>
            ) : (
              <div className="grid gap-4">
                {initialSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-semibold">
                          {sess.branch}
                        </Badge>
                        {sess.status === 'OPEN' ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            Ouverte
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Clôturée</Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          Ouverte par <strong>{sess.openedBy}</strong> le{' '}
                          {new Date(sess.openedAt).toLocaleString('fr-FR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                      {sess.closedAt ? (
                        <span className="text-xs text-muted-foreground">
                          Clôturée par <strong>{sess.closedBy}</strong> le{' '}
                          {new Date(sess.closedAt).toLocaleString('fr-FR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/35 p-3 text-xs sm:grid-cols-6">
                      <div>
                        <p className="text-muted-foreground">Fond initial</p>
                        <p className="font-semibold tabular-nums">
                          {formatPrice(sess.openingFloat, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Espèces attendues</p>
                        <p className="font-semibold tabular-nums">
                          {formatPrice(sess.expectedCash, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Wave</p>
                        <p className="font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                          {formatPrice(sess.expectedWave, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Bankily</p>
                        <p className="font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
                          {formatPrice(sess.expectedBankily, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Compté tiroir</p>
                        <p className="font-bold tabular-nums">
                          {sess.countedCash !== null
                            ? formatPrice(sess.countedCash, currency)
                            : 'En cours'}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Écart</p>
                        <p
                          className={`font-bold tabular-nums ${
                            sess.cashVariance === null
                              ? 'text-muted-foreground'
                              : sess.cashVariance === 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {sess.cashVariance !== null
                            ? `${sess.cashVariance >= 0 ? '+' : ''}${formatPrice(sess.cashVariance, currency)}`
                            : '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : activeTab === 'orders' ? (
        <Card className="border-border print:hidden">
          <CardHeader>
            <CardTitle className="text-base">Commandes boutique en ligne (/boutique)</CardTitle>
            <CardDescription>
              Confirmez et encaissez les commandes WhatsApp pour les intégrer au chiffre d&apos;affaires officiel, ou annulez pour réintégrer le stock.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {orderError ? (
              <p
                role="alert"
                className="rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive"
              >
                {orderError}
              </p>
            ) : null}

            {filteredOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-14 text-center">
                <Truck className="size-10 text-muted-foreground/30" aria-hidden="true" />
                <p className="mt-3 text-base font-medium text-foreground">
                  Aucune commande en ligne pour l&apos;instant
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Toutes les commandes passées depuis /boutique apparaîtront ici automatiquement.
                </p>
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredOrders.map((order) => {
                  const defaultMethod = CONFIRM_PAYMENT_OPTIONS.includes(order.paymentMethod)
                    ? order.paymentMethod
                    : 'Wave'
                  const selectedPay = orderPaymentChoice[order.id] || defaultMethod
                  const waPhone = (order.customerPhone || '').replace(/\D/g, '')

                  return (
                    <div
                      key={order.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs lg:flex-row lg:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            #{order.orderNumber}
                          </span>
                          {order.status === 'PENDING' ? (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              En attente
                            </Badge>
                          ) : order.status === 'CONFIRMED' ? (
                            <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300">
                              Confirmée &amp; Encaissée
                            </Badge>
                          ) : order.status === 'DELIVERED' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Livrée
                            </Badge>
                          ) : (
                            <Badge variant="destructive">Annulée (stock réintégré)</Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {new Date(order.createdAt).toLocaleString('fr-FR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-foreground">
                          {order.customerName} — {order.deliveryCity}
                          {order.customerPhone ? (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              ({order.customerPhone})
                            </span>
                          ) : null}
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {order.items
                            .map(
                              (it) =>
                                `${getItemQty(it)}x ${it.name || 'Article'}${
                                  it.variant ? ` (${it.variant})` : ''
                                }`
                            )
                            .join(' · ')}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <span className="text-base font-bold text-primary tabular-nums">
                            {formatPrice(order.total, currency)}
                          </span>
                          <PaymentBadge method={order.paymentMethod} />
                          {order.paymentStatus === 'SUBMITTED' ? (
                            <Badge className="bg-sky-500 text-white">
                              Preuve reçue : {order.paymentReference}
                            </Badge>
                          ) : order.paymentStatus === 'PAID' ? (
                            <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
                              Réglé en ligne
                            </Badge>
                          ) : null}
                          {order.tailoringDetails ? (
                            <Badge variant="outline" className="gap-1 text-[10px]">
                              <Ruler className="size-3" aria-hidden="true" />
                              Sur-mesure
                            </Badge>
                          ) : null}
                          <a
                            href={`/paiement/${order.orderNumber}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                          >
                            <ExternalLink className="size-3" aria-hidden="true" />
                            Lien paiement
                          </a>
                          {waPhone ? (
                            <a
                              href={`https://wa.me/${waPhone}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[#25D366]/15 px-2.5 py-1 text-[11px] font-semibold text-[#128C7E] hover:bg-[#25D366]/25 dark:text-[#25D366]"
                            >
                              <MessageCircle className="size-3" aria-hidden="true" />
                              Contacter client
                            </a>
                          ) : null}
                        </div>
                      </div>

                      {order.status !== 'CANCELLED' && order.status !== 'DELIVERED' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {order.status === 'PENDING' ? (
                            <>
                              <select
                                value={selectedPay}
                                onChange={(e) =>
                                  setOrderPaymentChoice((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                aria-label="Moyen d'encaissement reçu"
                                className="h-9 rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary"
                              >
                                {CONFIRM_PAYMENT_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isPendingOrder}
                                onClick={() =>
                                  handleOrderAction(order.id, 'CONFIRMED', selectedPay)
                                }
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                              >
                                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                Confirmer &amp; Encaisser
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isPendingOrder}
                              onClick={() => handleOrderAction(order.id, 'DELIVERED')}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <PackageCheck className="size-3.5" aria-hidden="true" />
                              Marquer Livrée
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isPendingOrder}
                            onClick={() => handleOrderAction(order.id, 'CANCELLED')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
                          >
                            <XCircle className="size-3.5" aria-hidden="true" />
                            Annuler
                          </button>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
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
                <div className="grid grid-cols-1 gap-3.5 md:hidden">
                  {filteredSales.map((sale) => {
                    const qty = getSaleTotalQty(sale.items)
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
                            <div className="mt-1 flex justify-end gap-1">
                              <PaymentBadge method={sale.paymentMethod} />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">{qty} art.</span> —{' '}
                            {sale.items
                              .map(
                                (i) =>
                                  `${i.name || 'Article'}${i.variant ? ` (${i.variant})` : ''}`
                              )
                              .join(', ')}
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

                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>N° Reçu</TableHead>
                        <TableHead>Date &amp; Heure</TableHead>
                        <TableHead>Détail des articles</TableHead>
                        <TableHead>Canal</TableHead>
                        <TableHead>Paiement</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSales.map((sale) => {
                        const active = selectedSale?.id === sale.id
                        const qty = getSaleTotalQty(sale.items)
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
                                {sale.items
                                  .map(
                                    (i) =>
                                      `${getItemQty(i)}x ${i.name || 'Article'}${
                                        i.variant ? ` (${i.variant})` : ''
                                      }`
                                  )
                                  .join(', ')}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[11px]">
                                {sale.source}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1">
                                <PaymentBadge method={sale.paymentMethod} />
                                {sale.paymentStatus && sale.paymentStatus !== 'PAID' ? (
                                  <Badge className="bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-300">
                                    Crédit
                                  </Badge>
                                ) : null}
                              </div>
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
      )}

      {/* 4. TIROIR LATÉRAL DE REÇU */}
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
                  <p className="text-xs font-semibold text-gray-800">
                    Paiement : {selectedSale.paymentMethod} ({selectedSale.source})
                  </p>
                  {selectedSale.cashierName ? (
                    <p className="text-[11px] text-gray-600">
                      Opérateur : {selectedSale.cashierName}
                    </p>
                  ) : null}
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
                            {item.variant ? ` (${item.variant})` : ''}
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
