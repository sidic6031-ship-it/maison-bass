'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, PackagePlus, ShoppingCart } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { KpiCards } from '@/components/dashboard/kpi-cards'
import { SalesChart, type SalesDay } from '@/components/dashboard/sales-chart'
import { TopProducts } from '@/components/dashboard/top-products'
import { StockAlerts } from '@/components/dashboard/stock-alerts'
import { RecentSales } from '@/components/dashboard/recent-sales'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { LOW_STOCK_THRESHOLD } from '@/lib/data'

type TimeFilter = 'today' | 'week' | 'month' | 'year' | 'all'

interface SaleRecord {
  id: string
  date: string
  total: number
  items: Array<{
    name?: string
    category?: string
    price?: number
    qty?: number
    quantity?: number
  }>
}

interface ProductRecord {
  id: string
  name: string
  description: string | null
  price: number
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
  dbOffline = false,
}: {
  initialSales: SaleRecord[]
  initialProducts: ProductRecord[]
  dbOffline?: boolean
}) {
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

    // 2. KPI financiers et volume réel
    const revenue = filteredSales.reduce((sum, sale) => sum + Number(sale.total || 0), 0)
    const salesCount = filteredSales.length

    let itemsSoldCount = 0
    const productSalesMap: Record<
      string,
      { name: string; category: string; sold: number; revenue: number }
    > = {}

    for (const sale of filteredSales) {
      if (!Array.isArray(sale.items)) continue
      for (const item of sale.items) {
        const qty = Number(item.quantity ?? item.qty ?? 0)
        const price = Number(item.price ?? 0)
        const itemName = item.name || 'Article'
        itemsSoldCount += qty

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
      chartData = Object.keys(monthMap).map((day) => ({
        day: `${day}`,
        ventes: monthMap[Number(day)],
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
      // Vue globale : agrégation chronologique par mois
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
      chartData = Array.from(monthlyTotals.entries()).map(([day, ventes]) => ({
        day,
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
      topProductsData,
      chartData,
      filteredSales,
    }
  }, [initialSales, initialProducts, timeFilter])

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
      subtitle="Pilotage en temps réel des ventes et des stocks"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <div className="flex flex-col gap-6">
        {/* Barre de filtres + actions rapides mobiles */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Période d'analyse"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/60 p-1 w-fit"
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

        {/* Zone 1 : Synthèse & 4 KPIs */}
        <KpiCards
          revenue={dashboardData.revenue}
          salesCount={dashboardData.salesCount}
          itemsSoldCount={dashboardData.itemsSoldCount}
          outOfStockCount={dashboardData.outOfStockCount}
          lowStockCount={dashboardData.lowStockCount}
          inventoryValue={dashboardData.inventoryValue}
          totalProductsCount={initialProducts.length}
          periodLabel={activeFilterMeta.label}
        />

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
