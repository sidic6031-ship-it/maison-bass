'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, PackagePlus, ShoppingCart, Smartphone, Truck } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { KpiCards } from '@/components/dashboard/kpi-cards'
import { SalesChart, type SalesDay } from '@/components/dashboard/sales-chart'
import { TopProducts } from '@/components/dashboard/top-products'
import { StockAlerts } from '@/components/dashboard/stock-alerts'
import { RecentSales } from '@/components/dashboard/recent-sales'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'
import { useCurrency } from '@/components/currency-context'

type TimeFilter = 'today' | 'week' | 'month' | 'year' | 'all'

interface SaleRecord {
  id: string
  date: string
  total: number
  costTotal: number | null
  paymentMethod: string
  source: 'POS' | 'ONLINE'
  branch?: 'Dakar' | 'Nouakchott'
  items: Array<{
    id?: string
    name?: string
    category?: string
    variant?: string | null
    price?: number
    purchasePrice?: number | null
    qty?: number
    quantity?: number
  }>
}

interface ProductRecord {
  id: string
  name: string
  description: string | null
  category: string
  price: number
  purchasePrice: number | null
  stock: number
}

const FILTER_OPTIONS: Array<{ id: TimeFilter; label: string; chartSubtitle: string }> = [
  { id: 'all', label: 'Vue globale', chartSubtitle: 'Évolution par mois (historique complet)' },
  { id: 'today', label: "Aujourd'hui", chartSubtitle: '7 derniers jours (comparatif)' },
  { id: 'week', label: 'Cette semaine', chartSubtitle: '7 derniers jours' },
  { id: 'month', label: 'Ce mois', chartSubtitle: 'Jours du mois en cours' },
  { id: 'year', label: 'Cette année', chartSubtitle: "Mois de l'année en cours" },
]

export default function DashboardClient({
  initialSales,
  initialProducts,
  pendingOrdersCount = 0,
  submittedProofsCount = 0,
  openCreditDebt = 0,
  abandonedCartsCount = 0,
  inTransitTransfersCount = 0,
  openRegistersCount = 0,
  topAffiliates = [],
  isAdmin = false,
  dbOffline = false,
}: {
  initialSales: SaleRecord[]
  initialProducts: ProductRecord[]
  pendingOrdersCount?: number
  submittedProofsCount?: number
  openCreditDebt?: number
  abandonedCartsCount?: number
  inTransitTransfersCount?: number
  openRegistersCount?: number
  topAffiliates?: Array<{
    code: string
    ownerName: string
    usesCount: number
    totalSalesMru: number
    commissionEarnedMru: number
  }>
  isAdmin?: boolean
  dbOffline?: boolean
}) {
  const { currency } = useCurrency()
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all')

  const dashboardData = useMemo(() => {
    const now = new Date()
    const todayStr = now.toISOString().split('T')[0]

    const startOfWeek = new Date(now)
    const day = startOfWeek.getDay() || 7
    startOfWeek.setHours(0, 0, 0, 0)
    startOfWeek.setDate(startOfWeek.getDate() - day + 1)

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfYear = new Date(now.getFullYear(), 0, 1)

    const productCostMap = new Map<string, number>()
    for (const p of initialProducts) {
      if (p.purchasePrice != null) {
        productCostMap.set(p.id, p.purchasePrice)
      }
    }

    // 1. Filtrer les ventes selon la période
    const filteredSales = initialSales.filter((sale) => {
      if (timeFilter === 'all') return true
      const saleDate = new Date(sale.date)
      switch (timeFilter) {
        case 'today':
          return sale.date.startsWith(todayStr)
        case 'week':
          return saleDate >= startOfWeek
        case 'month':
          return saleDate >= startOfMonth
        case 'year':
          return saleDate >= startOfYear
        default:
          return true
      }
    })

    // 2. KPI financiers, marge réelle (admin uniquement) et ventilation paiements
    const revenue = filteredSales.reduce((sum, sale) => sum + Number(sale.total || 0), 0)
    const salesCount = filteredSales.length

    let totalCost = 0
    let costedRevenue = 0
    let itemsSoldCount = 0

    const paymentBreakdownMap = new Map<string, { method: string; total: number; count: number }>()
    const channelTotals = { POS: 0, ONLINE: 0 }
    const branchTotals = { Dakar: 0, Nouakchott: 0 }
    const productSalesMap: Record<
      string,
      { name: string; category: string; sold: number; revenue: number }
    > = {}

    for (const sale of filteredSales) {
      const method = sale.paymentMethod || 'Espèces'
      const prevMethod = paymentBreakdownMap.get(method) || { method, total: 0, count: 0 }
      prevMethod.total += Number(sale.total || 0)
      prevMethod.count += 1
      paymentBreakdownMap.set(method, prevMethod)

      if (sale.source === 'ONLINE') channelTotals.ONLINE += Number(sale.total || 0)
      else channelTotals.POS += Number(sale.total || 0)

      if (sale.branch === 'Nouakchott') branchTotals.Nouakchott += Number(sale.total || 0)
      else branchTotals.Dakar += Number(sale.total || 0)

      let saleCost = 0
      let saleHasCost = false

      if (isAdmin && sale.costTotal != null) {
        saleCost = sale.costTotal
        saleHasCost = true
      }

      if (Array.isArray(sale.items)) {
        for (const item of sale.items) {
          const qty = Number(item.quantity ?? item.qty ?? 0)
          const price = Number(item.price ?? 0)
          const itemName = item.name || 'Article'
          itemsSoldCount += qty

          if (isAdmin && sale.costTotal == null) {
            const unitCost =
              item.purchasePrice != null
                ? item.purchasePrice
                : item.id
                  ? productCostMap.get(item.id)
                  : undefined
            if (unitCost != null) {
              saleCost += unitCost * qty
              saleHasCost = true
            }
          }

          if (!productSalesMap[itemName]) {
            productSalesMap[itemName] = {
              name: itemName,
              category: item.category || 'Boutique',
              sold: 0,
              revenue: 0,
            }
          }
          productSalesMap[itemName].sold += qty
          productSalesMap[itemName].revenue += price * qty
        }
      }

      if (isAdmin && saleHasCost) {
        totalCost += saleCost
        costedRevenue += Number(sale.total || 0)
      }
    }

    const netMargin = isAdmin && costedRevenue > 0 ? costedRevenue - totalCost : null
    const marginPercent =
      netMargin !== null && costedRevenue > 0
        ? Math.round((netMargin / costedRevenue) * 100)
        : null

    const paymentBreakdown = Array.from(paymentBreakdownMap.values()).sort(
      (a, b) => b.total - a.total
    )

    const topProductsData = Object.values(productSalesMap)
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5)

    // 3. Santé des stocks
    const outOfStockCount = initialProducts.filter((p) => p.stock === 0).length
    const lowStockCount = initialProducts.filter(
      (p) => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD
    ).length
    const inventoryValue = initialProducts.reduce((sum, p) => sum + p.price * p.stock, 0)

    // 4. Série temporelle du graphique
    let chartData: SalesDay[] = []

    if (timeFilter === 'today' || timeFilter === 'week') {
      const last7DaysMap: Record<string, number> = {}
      for (let i = 6; i >= 0; i--) {
        const d = new Date()
        d.setDate(d.getDate() - i)
        const dateKey = d.toISOString().split('T')[0]
        last7DaysMap[dateKey] = 0
      }
      for (const sale of initialSales) {
        const saleDate = sale.date.split('T')[0]
        if (last7DaysMap[saleDate] !== undefined) {
          last7DaysMap[saleDate] += sale.total
        }
      }
      chartData = Object.keys(last7DaysMap).map((dateKey) => {
        const d = new Date(dateKey)
        const dayLabel = d.toLocaleDateString('fr-FR', { weekday: 'short' })
        return {
          day: dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1),
          ventes: last7DaysMap[dateKey],
        }
      })
    } else if (timeFilter === 'month') {
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
      const monthMap: Record<number, number> = {}
      for (let i = 1; i <= daysInMonth; i++) monthMap[i] = 0

      for (const sale of filteredSales) {
        const dayOfMonth = new Date(sale.date).getDate()
        if (monthMap[dayOfMonth] !== undefined) monthMap[dayOfMonth] += sale.total
      }
      chartData = Object.keys(monthMap).map((dayNum) => ({
        day: `${dayNum}`,
        ventes: monthMap[Number(dayNum)],
      }))
    } else if (timeFilter === 'year') {
      const monthsMap: Record<string, number> = {}
      for (let i = 0; i < 12; i++) {
        const m = new Date(now.getFullYear(), i, 1).toLocaleDateString('fr-FR', {
          month: 'short',
        })
        monthsMap[m.charAt(0).toUpperCase() + m.slice(1)] = 0
      }
      for (const sale of filteredSales) {
        const mStr = new Date(sale.date).toLocaleDateString('fr-FR', { month: 'short' })
        const mKey = mStr.charAt(0).toUpperCase() + mStr.slice(1)
        if (monthsMap[mKey] !== undefined) monthsMap[mKey] += sale.total
      }
      chartData = Object.keys(monthsMap).map((m) => ({ day: m, ventes: monthsMap[m] }))
    } else {
      const monthlyTotals = new Map<string, number>()
      const ordered = [...filteredSales].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      )
      for (const sale of ordered) {
        const label = new Date(sale.date).toLocaleDateString('fr-FR', {
          month: 'short',
          year: '2-digit',
        })
        const formatted = label.charAt(0).toUpperCase() + label.slice(1)
        monthlyTotals.set(formatted, (monthlyTotals.get(formatted) ?? 0) + sale.total)
      }
      chartData = Array.from(monthlyTotals.entries()).map(([dayLabel, ventes]) => ({
        day: dayLabel,
        ventes,
      }))
    }

    return {
      revenue,
      salesCount,
      itemsSoldCount,
      outOfStockCount,
      lowStockCount,
      inventoryValue,
      netMargin,
      marginPercent,
      paymentBreakdown,
      channelTotals,
      branchTotals,
      topProductsData,
      chartData,
      filteredSales,
    }
  }, [initialSales, initialProducts, timeFilter, isAdmin])

  const activeFilterMeta = FILTER_OPTIONS.find((f) => f.id === timeFilter) ?? FILTER_OPTIONS[0]

  const headerActions = (
    <div className="hidden items-center gap-2 md:flex">
      <Link
        href="/caisse"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
      >
        <ShoppingCart className="size-3.5" aria-hidden="true" />
        Ouvrir la Caisse
      </Link>
      <Link
        href="/stocks/ajouter"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        <PackagePlus className="size-3.5" aria-hidden="true" />
        Nouveau produit
      </Link>
      <Link
        href="/boutique"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <ExternalLink className="size-3.5" aria-hidden="true" />
        Boutique
      </Link>
    </div>
  )

  return (
    <AppShell
      title="Tableau de bord"
      subtitle="Pilotage en temps réel des ventes, marges et stocks"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <div className="flex flex-col gap-6">
        {/* Bandeaux alertes : commandes en attente, preuves Wave/Bankily & crédits clients */}
        {submittedProofsCount > 0 ? (
          <Link
            href="/historique"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/35 bg-sky-500/10 px-4 py-3 text-sm transition-colors hover:bg-sky-500/15"
          >
            <div className="flex items-center gap-2.5">
              <Smartphone className="size-4.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span className="font-medium text-foreground">
                <strong className="text-sky-700 dark:text-sky-300">
                  {submittedProofsCount} preuve{submittedProofsCount > 1 ? 's' : ''} Wave / Bankily
                </strong>{' '}
                soumise{submittedProofsCount > 1 ? 's' : ''} par des clients — à valider en caisse
              </span>
            </div>
            <Badge className="bg-sky-600 text-white">Vérifier dans Historique →</Badge>
          </Link>
        ) : null}

        {pendingOrdersCount > 0 ? (
          <Link
            href="/historique"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm transition-colors hover:bg-amber-500/15"
          >
            <div className="flex items-center gap-2.5">
              <Truck className="size-4.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span className="font-medium text-foreground">
                <strong className="text-amber-700 dark:text-amber-300">
                  {pendingOrdersCount} commande{pendingOrdersCount > 1 ? 's' : ''} en ligne
                </strong>{' '}
                en attente de confirmation / encaissement WhatsApp
              </span>
            </div>
            <Badge className="bg-amber-500 text-white">Traiter dans Historique →</Badge>
          </Link>
        ) : null}

        {openCreditDebt > 0 ? (
          <Link
            href="/clients"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm transition-colors hover:border-primary/40"
          >
            <span className="font-medium text-foreground">
              Crédits Boutique à recouvrer :{' '}
              <strong className="text-primary">{formatPrice(openCreditDebt, currency)}</strong>
            </span>
            <Badge variant="outline">Relancer / Encaisser dans Clients →</Badge>
          </Link>
        ) : null}

        {(abandonedCartsCount > 0 || inTransitTransfersCount > 0 || openRegistersCount > 0) ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Link
              href="/marketing"
              className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-xs font-medium transition-colors hover:border-primary/40"
            >
              <span>
                Paniers abandonnés à relancer :{' '}
                <strong className="text-amber-600 dark:text-amber-400">{abandonedCartsCount}</strong>
              </span>
              <span className="text-primary">Relancer →</span>
            </Link>
            <Link
              href="/stocks"
              className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-xs font-medium transition-colors hover:border-primary/40"
            >
              <span>
                Transferts Dakar ↔ NKC en transit :{' '}
                <strong className="text-foreground">{inTransitTransfersCount}</strong>
              </span>
              <span className="text-primary">Stocks →</span>
            </Link>
            <Link
              href="/caisse"
              className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-xs font-medium transition-colors hover:border-primary/40"
            >
              <span>
                Caisses ouvertes en cours :{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">{openRegistersCount}</strong>
              </span>
              <span className="text-primary">Caisse →</span>
            </Link>
          </div>
        ) : null}

        {/* Barre de filtres + actions rapides mobiles */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Période d'analyse"
            className="flex w-fit flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1"
          >
            {FILTER_OPTIONS.map((tab) => {
              const active = timeFilter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTimeFilter(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-all sm:text-sm ${
                    active
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Link
              href="/caisse"
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              <ShoppingCart className="size-3.5" aria-hidden="true" />
              Caisse
            </Link>
            <Link
              href="/stocks/ajouter"
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground"
            >
              <PackagePlus className="size-3.5" aria-hidden="true" />
              + Produit
            </Link>
          </div>
        </div>

        {/* Zone 1 : Synthèse & 4 KPIs (marge affichée uniquement pour l'admin) */}
        <KpiCards
          revenue={dashboardData.revenue}
          salesCount={dashboardData.salesCount}
          itemsSoldCount={dashboardData.itemsSoldCount}
          outOfStockCount={dashboardData.outOfStockCount}
          lowStockCount={dashboardData.lowStockCount}
          inventoryValue={dashboardData.inventoryValue}
          totalProductsCount={initialProducts.length}
          periodLabel={activeFilterMeta.label}
          isAdmin={isAdmin}
          netMargin={dashboardData.netMargin}
          marginPercent={dashboardData.marginPercent}
        />

        {/* Répartition par mode de paiement et canal (si ventes présentes) */}
        {dashboardData.paymentBreakdown.length > 0 ? (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Smartphone className="size-4 text-primary" aria-hidden="true" />
                    Encaissements par mode de règlement
                  </CardTitle>
                  <CardDescription>
                    Dakar : {formatPrice(dashboardData.branchTotals.Dakar, currency)} •
                    Nouakchott : {formatPrice(dashboardData.branchTotals.Nouakchott, currency)} •
                    Caisse POS : {formatPrice(dashboardData.channelTotals.POS, currency)} •
                    En ligne : {formatPrice(dashboardData.channelTotals.ONLINE, currency)}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {dashboardData.paymentBreakdown.map((entry) => (
                  <div
                    key={entry.method}
                    className="rounded-xl border border-border/80 bg-muted/30 p-3"
                  >
                    <p className="text-xs font-medium text-muted-foreground">{entry.method}</p>
                    <p className="mt-1 text-base font-bold text-foreground tabular-nums">
                      {formatPrice(entry.total, currency)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {entry.count} ticket{entry.count > 1 ? 's' : ''}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Zone 2 : Courbe des ventes + Alertes de stock */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SalesChart
              data={dashboardData.chartData}
              subtitle={activeFilterMeta.chartSubtitle}
            />
          </div>
          <div className="lg:col-span-5">
            <StockAlerts products={initialProducts} />
          </div>
        </div>

        {/* Top Affiliés si ventes générées */}
        {topAffiliates.length > 0 ? (
          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Performance des liens affiliés &amp; parrainage</CardTitle>
                  <CardDescription>Attribution automatique via ?ref=CODE</CardDescription>
                </div>
                <Link href="/marketing" className="text-xs font-semibold text-primary hover:underline">
                  Gérer dans Marketing →
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {topAffiliates.map((aff) => (
                  <div
                    key={aff.code}
                    className="rounded-xl border border-border/80 bg-muted/30 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-primary">{aff.code}</span>
                      <Badge variant="secondary">{aff.usesCount} vente(s)</Badge>
                    </div>
                    <p className="mt-1 font-medium text-foreground">{aff.ownerName}</p>
                    <p className="mt-1 font-bold tabular-nums">
                      {formatPrice(aff.totalSalesMru, currency)}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Zone 3 : Top 5 + Dernières transactions */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TopProducts
              products={dashboardData.topProductsData}
              subtitle={`Classement — ${activeFilterMeta.label}`}
            />
          </div>
          <div className="lg:col-span-5">
            <RecentSales sales={dashboardData.filteredSales} />
          </div>
        </div>
      </div>
    </AppShell>
  )
}
