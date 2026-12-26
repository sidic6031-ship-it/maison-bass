import Link from 'next/link'
import { ShoppingCart, PackagePlus } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { InventoryManager } from '@/components/stocks/inventory-manager'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function StocksPage() {
  const { data: products, dbOffline } = await safeDbQuery(
    () =>
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    []
  )

  const formattedProducts = products.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    stock: p.stock,
    image_url: p.image_url,
  }))

  const headerActions = (
    <div className="hidden items-center gap-2 sm:flex">
      <Link
        href="/caisse"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        <ShoppingCart className="size-3.5" aria-hidden="true" />
        Ouvrir la Caisse
      </Link>
      <Link
        href="/stocks/ajouter"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
      >
        <PackagePlus className="size-3.5" aria-hidden="true" />
        Page d&apos;ajout
      </Link>
    </div>
  )

  return (
    <AppShell
      title="Gestion de l'Inventaire"
      subtitle="Catalogue, niveaux de stock et réapprovisionnement en temps réel"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <InventoryManager initialProducts={formattedProducts} />
    </AppShell>
  )
}
