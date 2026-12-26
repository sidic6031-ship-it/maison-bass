import Link from 'next/link'
import { LayoutDashboard, ShoppingCart } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import {
  SalesHistoryClient,
  type HistorySaleItem,
} from '@/components/historique/sales-history-client'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

function parseSaleItems(raw: unknown): HistorySaleItem[] {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export default async function HistoryPage() {
  const { data: sales, dbOffline } = await safeDbQuery(
    () =>
      prisma.sale.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    []
  )

  const formattedSales = sales.map((sale) => ({
    id: sale.id,
    date: sale.createdAt.toISOString(),
    total: sale.total,
    items: parseSaleItems(sale.items),
  }))

  const headerActions = (
    <div className="hidden items-center gap-2 sm:flex">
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
      title="Historique des Ventes"
      subtitle="Registre officiel MySQL, export comptable et réédition des reçus"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <SalesHistoryClient initialSales={formattedSales} />
    </AppShell>
  )
}
