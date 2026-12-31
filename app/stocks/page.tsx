import { cookies } from 'next/headers'
import Link from 'next/link'
import { ShoppingCart, PackagePlus } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import {
  InventoryManager,
  type InventoryMovement,
  type InventoryProduct,
  type InventoryTransfer,
} from '@/components/stocks/inventory-manager'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import {
  inferCategory,
  parseBundleProductIds,
  parseVariants,
  splitBranchStock,
} from '@/lib/catalog'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function StocksPage() {
  const role = (await cookies()).get('session_role')?.value
  const isAdmin = role === 'admin'

  const [
    { data: products, dbOffline: prodOffline },
    { data: movements, dbOffline: movOffline },
    { data: transfers, dbOffline: trOffline },
  ] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.product.findMany({
          orderBy: { createdAt: 'desc' },
        }),
      []
    ),
    safeDbQuery(
      () =>
        prisma.movement.findMany({
          take: 40,
          orderBy: { createdAt: 'desc' },
          include: {
            product: {
              select: { name: true },
            },
          },
        }),
      []
    ),
    safeDbQuery(
      () =>
        prisma.stockTransfer.findMany({
          take: 40,
          orderBy: { createdAt: 'desc' },
          include: {
            product: {
              select: { name: true },
            },
          },
        }),
      []
    ),
  ])

  const formattedProducts: InventoryProduct[] = products.map((p) => {
    const branches = splitBranchStock(p.stock, p.stockDakar, p.stockNouakchott)
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      category: inferCategory(p.name, p.description, p.category),
      price: p.price,
      purchasePrice: isAdmin ? p.purchasePrice : null,
      stock: p.stock,
      stockDakar: branches.dakar,
      stockNouakchott: branches.nouakchott,
      stockTransit: p.stockTransit,
      variants: parseVariants(p.variants),
      isPreorder: p.isPreorder,
      preorderEndDate: p.preorderEndDate ? p.preorderEndDate.toISOString() : null,
      allowCustomTailoring: p.allowCustomTailoring,
      tailoringSurcharge: p.tailoringSurcharge,
      bundleProductIds: parseBundleProductIds(p.bundleProductIds),
      bundleDiscountPercent: p.bundleDiscountPercent,
      image_url: p.image_url,
    }
  })

  const formattedMovements: InventoryMovement[] = movements.map((m) => ({
    id: m.id,
    type: m.type === 'IN' ? 'IN' : 'OUT',
    quantity: m.quantity,
    reason: m.reason || 'Mouvement de stock',
    productName: m.product?.name || 'Produit',
    createdAt: m.createdAt.toISOString(),
  }))

  const formattedTransfers: InventoryTransfer[] = transfers.map((t) => ({
    id: t.id,
    productId: t.productId,
    productName: t.product?.name || 'Produit',
    fromBranch: t.fromBranch,
    toBranch: t.toBranch,
    quantity: t.quantity,
    status:
      t.status === 'RECEIVED'
        ? 'RECEIVED'
        : t.status === 'CANCELLED'
          ? 'CANCELLED'
          : 'IN_TRANSIT',
    note: t.note,
    createdBy: t.createdBy,
    receivedBy: t.receivedBy,
    createdAt: t.createdAt.toISOString(),
    receivedAt: t.receivedAt ? t.receivedAt.toISOString() : null,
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
      subtitle="Stocks Dakar & Nouakchott, transferts inter-boutiques, variantes et mouvements"
      actions={headerActions}
    >
      {prodOffline || movOffline || trOffline ? <DbOfflineBanner /> : null}
      <InventoryManager
        initialProducts={formattedProducts}
        initialMovements={formattedMovements}
        initialTransfers={formattedTransfers}
        isAdmin={isAdmin}
      />
    </AppShell>
  )
}
