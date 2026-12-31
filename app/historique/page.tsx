import Link from 'next/link'
import { LayoutDashboard, ShoppingCart, Users } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import {
  SalesHistoryClient,
  type HistoryOrder,
  type HistorySale,
  type HistorySaleItem,
} from '@/components/historique/sales-history-client'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import { parseMeasurements } from '@/lib/catalog'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

function parseItems(raw: unknown): HistorySaleItem[] {
  if (Array.isArray(raw)) return raw as HistorySaleItem[]
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as HistorySaleItem[]) : []
    } catch {
      return []
    }
  }
  return []
}

export default async function HistoryPage() {
  const [{ data: sales, dbOffline: salesOffline }, { data: orders, dbOffline: ordersOffline }] =
    await Promise.all([
      safeDbQuery(
        () =>
          prisma.sale.findMany({
            orderBy: { createdAt: 'desc' },
          }),
        []
      ),
      safeDbQuery(
        () =>
          prisma.order.findMany({
            orderBy: { createdAt: 'desc' },
          }),
        []
      ),
    ])

  const formattedSales: HistorySale[] = sales.map((sale) => ({
    id: sale.id,
    date: sale.createdAt.toISOString(),
    total: sale.total,
    amountPaid: sale.amountPaid ?? sale.total,
    paymentStatus: sale.paymentStatus || 'PAID',
    paymentMethod: sale.paymentMethod || 'Espèces',
    source: sale.source === 'ONLINE' ? 'En ligne' : 'Caisse',
    cashierName: sale.cashierName || null,
    items: parseItems(sale.items),
  }))

  const formattedOrders: HistoryOrder[] = orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    deliveryCity: order.deliveryCity,
    currency: order.currency,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus || 'UNPAID',
    paymentReference: order.paymentReference || null,
    amountPaid: order.amountPaid ?? 0,
    tailoringDetails: parseMeasurements(order.tailoringDetails),
    status:
      order.status === 'CONFIRMED' ||
      order.status === 'DELIVERED' ||
      order.status === 'CANCELLED'
        ? order.status
        : 'PENDING',
    saleId: order.saleId,
    total: order.total,
    items: parseItems(order.items),
    createdAt: order.createdAt.toISOString(),
  }))

  const headerActions = (
    <div className="hidden items-center gap-2 sm:flex">
      <Link
        href="/clients"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        <Users className="size-3.5" aria-hidden="true" />
        Clients &amp; Crédits
      </Link>
      <Link
        href="/caisse"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
      >
        <ShoppingCart className="size-3.5" aria-hidden="true" />
        Nouvelle vente
      </Link>
      <Link
        href="/"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        <LayoutDashboard className="size-3.5" aria-hidden="true" />
        Tableau de bord
      </Link>
    </div>
  )

  return (
    <AppShell
      title="Historique & Commandes"
      subtitle="Ventes encaissées, paiements Wave / Bankily et suivi des commandes en ligne"
      actions={headerActions}
    >
      {salesOffline || ordersOffline ? <DbOfflineBanner /> : null}
      <SalesHistoryClient initialSales={formattedSales} initialOrders={formattedOrders} />
    </AppShell>
  )
}
