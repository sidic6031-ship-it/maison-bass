import Link from 'next/link'
import { ShoppingCart } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import {
  CustomersClient,
  type CrmCustomerItem,
} from '@/components/clients/customers-client'
import { safeDbQuery } from '@/lib/db-safe'
import { parseMeasurements } from '@/lib/catalog'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function ClientsPage() {
  const [{ data: customers, dbOffline }, { data: shop }] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.customer.findMany({
          orderBy: [{ debtBalance: 'desc' }, { updatedAt: 'desc' }],
          include: {
            sales: {
              where: { paymentStatus: { in: ['PARTIAL', 'UNPAID'] } },
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                total: true,
                amountPaid: true,
                dueDate: true,
                createdAt: true,
              },
            },
            _count: {
              select: { orders: true, sales: true },
            },
          },
        }),
      []
    ),
    safeDbQuery(() => prisma.shop.findFirst(), null),
  ])

  const formatted: CrmCustomerItem[] = customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    city: c.city,
    measurements: parseMeasurements(c.measurements),
    creditBalance: c.creditBalance,
    debtBalance: c.debtBalance,
    totalSpent: c.totalSpent,
    notes: c.notes,
    ordersCount: c._count.orders + c._count.sales,
    openSales: c.sales.map((s) => ({
      id: s.id,
      total: s.total,
      amountPaid: s.amountPaid ?? 0,
      dueDate: s.dueDate ? s.dueDate.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
    })),
    createdAt: c.createdAt.toISOString(),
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
    </div>
  )

  return (
    <AppShell
      title="Clients & Crédits"
      subtitle="CRM WhatsApp, mensurations sur-mesure, avoirs et recouvrement Crédit Boutique"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <CustomersClient
        initialCustomers={formatted}
        shopName={shop?.name || 'Maison B.A.S.S.'}
        waveNumber={shop?.waveNumber || ''}
        bankilyCode={shop?.bankilyMerchantCode || shop?.bankilyPhone || ''}
      />
    </AppShell>
  )
}
