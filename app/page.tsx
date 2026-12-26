import prisma from '@/lib/prisma'
import { safeDbQuery } from '@/lib/db-safe'
import DashboardClient from './dashboard-client'

// Force Next.js à recalculer cette page à chaque visite pour avoir du temps réel
export const dynamic = 'force-dynamic'

function parseSaleItems(raw: unknown) {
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

export default async function DashboardPage() {
  const [{ data: sales, dbOffline: salesOffline }, { data: products, dbOffline: productsOffline }] =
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
          prisma.product.findMany({
            orderBy: [{ stock: 'asc' }, { createdAt: 'desc' }],
          }),
        []
      ),
    ])

  const formattedSales = sales.map((sale) => ({
    id: sale.id,
    date: sale.createdAt.toISOString(),
    total: sale.total,
    items: parseSaleItems(sale.items),
  }))

  const formattedProducts = products.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    stock: p.stock,
  }))

  return (
    <DashboardClient
      initialSales={formattedSales}
      initialProducts={formattedProducts}
      dbOffline={salesOffline || productsOffline}
    />
  )
}
