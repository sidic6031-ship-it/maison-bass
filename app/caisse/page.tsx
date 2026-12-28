import Link from 'next/link'
import { Package, History } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import PosInterface from '@/components/caisse/pos-interface'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import { inferCategory, parseVariants } from '@/lib/catalog'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function CaissePage() {
  const { data: products, dbOffline } = await safeDbQuery(
    () =>
      prisma.product.findMany({
        orderBy: [{ stock: 'desc' }, { createdAt: 'desc' }],
      }),
    []
  )

  const formattedProducts = products.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    category: inferCategory(p.name, p.description, p.category),
    price: p.price,
    stock: p.stock,
    variants: parseVariants(p.variants),
    image_url: p.image_url,
  }))

  const headerActions = (
    <div className="hidden items-center gap-2 sm:flex">
      <Link
        href="/stocks"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        <Package className="size-3.5" aria-hidden="true" />
        Stocks
      </Link>
      <Link
        href="/historique"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <History className="size-3.5" aria-hidden="true" />
        Historique
      </Link>
    </div>
  )

  return (
    <AppShell
      title="Point de Vente"
      subtitle="Encaissement rapide avec variantes, Wave / Orange Money / Bankily et mise à jour du stock"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <PosInterface products={formattedProducts} />
    </AppShell>
  )
}
