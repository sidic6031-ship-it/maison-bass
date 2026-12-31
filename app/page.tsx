import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { safeDbQuery } from '@/lib/db-safe'
import { inferCategory } from '@/lib/catalog'
import DashboardClient from './dashboard-client'

export const dynamic = 'force-dynamic'

function parseSaleItems(raw: unknown, includeCosts: boolean) {
  let list: unknown[] = []
  if (Array.isArray(raw)) list = raw
  else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) list = parsed
    } catch {
      list = []
    }
  }

  return list.map((item) => {
    const it = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    return {
      id: it.id ? String(it.id) : undefined,
      name: it.name ? String(it.name) : undefined,
      category: it.category ? String(it.category) : undefined,
      variant: it.variant ? String(it.variant) : null,
      price: Number(it.price ?? 0),
      purchasePrice:
        includeCosts && it.purchasePrice != null ? Number(it.purchasePrice) : null,
      qty: Number(it.qty ?? it.quantity ?? 0),
      quantity: Number(it.quantity ?? it.qty ?? 0),
    }
  })
}

export default async function DashboardPage() {
  const role = (await cookies()).get('session_role')?.value
  const isAdmin = role === 'admin'

  const [
    { data: sales, dbOffline: salesOffline },
    { data: products, dbOffline: productsOffline },
    { data: pendingOrdersCount, dbOffline: ordersOffline },
    { data: submittedProofsCount },
    { data: customerDebtAgg },
    { data: abandonedCartsCount },
    { data: inTransitTransfersCount },
    { data: openRegistersCount },
    { data: topAffiliates },
  ] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.sale.findMany({
          orderBy: { createdAt: 'desc' },
        }),
      []
    ),
    safeDbQuery(
      () =>
        prisma.product.findMany({
          orderBy: [{ stock: 'asc' }, { createdAt: 'desc' }],
        }),
      []
    ),
    safeDbQuery(
      () =>
        prisma.order.count({
          where: { status: 'PENDING' },
        }),
      0
    ),
    safeDbQuery(
      () =>
        prisma.order.count({
          where: { paymentStatus: 'SUBMITTED', status: { not: 'CANCELLED' } },
        }),
      0
    ),
    safeDbQuery(
      () =>
        prisma.customer.aggregate({
          _sum: { debtBalance: true },
        }),
      { _sum: { debtBalance: 0 } }
    ),
    safeDbQuery(
      () =>
        prisma.abandonedCart.count({
          where: { recovered: false },
        }),
      0
    ),
    safeDbQuery(
      () =>
        prisma.stockTransfer.count({
          where: { status: 'IN_TRANSIT' },
        }),
      0
    ),
    safeDbQuery(
      () =>
        prisma.cashRegisterSession.count({
          where: { status: 'OPEN' },
        }),
      0
    ),
    safeDbQuery(
      () =>
        prisma.affiliateCode.findMany({
          where: { usesCount: { gt: 0 } },
          orderBy: { totalSalesMru: 'desc' },
          take: 4,
          select: {
            code: true,
            ownerName: true,
            usesCount: true,
            totalSalesMru: true,
            commissionEarnedMru: true,
          },
        }),
      []
    ),
  ])

  const formattedSales = sales.map((sale) => ({
    id: sale.id,
    date: sale.createdAt.toISOString(),
    total: sale.total,
    costTotal: isAdmin ? sale.costTotal : null,
    paymentMethod: sale.paymentMethod || 'Espèces',
    source: (sale.source === 'ONLINE' ? 'ONLINE' : 'POS') as 'POS' | 'ONLINE',
    branch: (sale.branch === 'Nouakchott' ? 'Nouakchott' : 'Dakar') as 'Dakar' | 'Nouakchott',
    items: parseSaleItems(sale.items, isAdmin),
  }))

  const formattedProducts = products.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    category: inferCategory(p.name, p.description, p.category),
    price: p.price,
    purchasePrice: isAdmin ? p.purchasePrice : null,
    stock: p.stock,
  }))

  return (
    <DashboardClient
      initialSales={formattedSales}
      initialProducts={formattedProducts}
      pendingOrdersCount={pendingOrdersCount}
      submittedProofsCount={submittedProofsCount}
      openCreditDebt={Number(customerDebtAgg._sum.debtBalance || 0)}
      abandonedCartsCount={abandonedCartsCount}
      inTransitTransfersCount={inTransitTransfersCount}
      openRegistersCount={openRegistersCount}
      topAffiliates={topAffiliates}
      isAdmin={isAdmin}
      dbOffline={salesOffline || productsOffline || ordersOffline}
    />
  )
}
