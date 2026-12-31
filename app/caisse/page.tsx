import Link from 'next/link'
import { Package, History, Users } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import PosInterface, { type OpenRegisterSessionInfo } from '@/components/caisse/pos-interface'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { safeDbQuery } from '@/lib/db-safe'
import { inferCategory, parseVariants, splitBranchStock } from '@/lib/catalog'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function CaissePage() {
  const [
    { data: products, dbOffline },
    { data: customers },
    { data: shop },
    { data: openSessions },
  ] = await Promise.all([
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
    safeDbQuery(
      () =>
        prisma.cashRegisterSession.findMany({
          where: { status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
        }),
      []
    ),
  ])

  const formattedProducts = products.map((p) => {
    const branches = splitBranchStock(p.stock, p.stockDakar, p.stockNouakchott)
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      category: inferCategory(p.name, p.description, p.category),
      price: p.price,
      stock: p.stock,
      stockDakar: branches.dakar,
      stockNouakchott: branches.nouakchott,
      variants: parseVariants(p.variants),
      image_url: p.image_url,
    }
  })

  // Calcul des totaux théoriques en direct pour chaque caisse ouverte
  const sessionsWithLiveTotals: OpenRegisterSessionInfo[] = await Promise.all(
    openSessions.map(async (session) => {
      const salesSinceOpen = await prisma.sale.findMany({
        where: {
          source: 'POS',
          branch: session.branch,
          createdAt: { gte: session.openedAt },
        },
        select: { total: true, amountPaid: true, paymentMethod: true },
      })

      let cashSales = 0
      let wave = 0
      let orangeMoney = 0
      let bankily = 0
      let card = 0

      for (const s of salesSinceOpen) {
        const collected = s.amountPaid ?? s.total
        const m = (s.paymentMethod || '').toLowerCase()
        if (m.includes('wave')) wave += collected
        else if (m.includes('orange')) orangeMoney += collected
        else if (m.includes('bankily')) bankily += collected
        else if (m.includes('carte')) card += collected
        else cashSales += collected
      }

      return {
        id: session.id,
        branch: session.branch === 'Nouakchott' ? 'Nouakchott' : 'Dakar',
        openedBy: session.openedBy,
        openingFloat: session.openingFloat,
        expectedCash: session.openingFloat + cashSales,
        expectedWave: wave,
        expectedOrangeMoney: orangeMoney,
        expectedBankily: bankily,
        expectedCard: card,
        ticketsCount: salesSinceOpen.length,
        openedAt: session.openedAt.toISOString(),
      }
    })
  )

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
      subtitle="Caisse Dakar / Nouakchott, fond de caisse, QR Wave / Bankily et Crédit Boutique"
      actions={headerActions}
    >
      {dbOffline ? <DbOfflineBanner /> : null}
      <PosInterface
        products={formattedProducts}
        customers={customers}
        openSessions={sessionsWithLiveTotals}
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
