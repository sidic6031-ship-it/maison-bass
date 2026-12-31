import Link from 'next/link'
import { Package, History, Users } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import PosInterface from '@/components/caisse/pos-interface'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import { inferCategory, parseVariants } from '@/lib/catalog'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function CaissePage() {
  const [{ data: products, dbOffline }, { data: customers }, { data: shop }] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.product.findMany({
          orderBy: [{ stock: 'desc' }, { createdAt: 'desc' }],
        }),
      []
    ),
    safeDbQuery(
      () =>
        prisma.customer.findMany({
          orderBy: { name: 'asc' },
          select: { id: true, name: true, phone: true, debtBalance: true },
        }),
      []
    ),
    safeDbQuery(() => prisma.shop.findFirst(), null),
  ])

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
        href="/clients"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        <Users className="size-3.5" aria-hidden="true" />
        Clients &amp; Crédits
      </Link>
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
      subtitle="Encaissement rapide avec variantes, QR Wave / Bankily et Crédit Boutique"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <PosInterface
        products={formattedProducts}
        customers={customers}
        shopPaymentInfo={{
          waveNumber: shop?.waveNumber || shop?.whatsapp || '221787173264',
          wavePaymentLink: shop?.wavePaymentLink || '',
          bankilyPhone: shop?.bankilyPhone || '41023581',
          bankilyMerchantCode: shop?.bankilyMerchantCode || '',
        }}
      />
    </AppShell>
  )
}
