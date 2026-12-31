import { cookies } from 'next/headers'
import Link from 'next/link'
import { ShoppingBag, Users } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import {
  MarketingClient,
  type AbandonedCartItem,
  type AffiliateCodeItem,
} from '@/components/marketing/marketing-client'
import { safeDbQuery } from '@/lib/db-safe'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function MarketingPage() {
  const role = (await cookies()).get('session_role')?.value
  const isAdmin = role === 'admin'

  const [
    { data: affiliates, dbOffline: affOffline },
    { data: carts, dbOffline: cartOffline },
    { data: shop },
  ] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.affiliateCode.findMany({
          orderBy: [{ totalSalesMru: 'desc' }, { createdAt: 'desc' }],
        }),
      []
    ),
    safeDbQuery(
      () =>
        prisma.abandonedCart.findMany({
          where: { recovered: false },
          orderBy: { updatedAt: 'desc' },
          take: 50,
        }),
      []
    ),
    safeDbQuery(() => prisma.shop.findFirst(), null),
  ])

  const formattedAffiliates: AffiliateCodeItem[] = affiliates.map((a) => ({
    id: a.id,
    code: a.code,
    ownerName: a.ownerName,
    ownerPhone: a.ownerPhone,
    type: a.type === 'REFERRAL' ? 'REFERRAL' : 'INFLUENCER',
    discountPercent: a.discountPercent,
    commissionPercent: a.commissionPercent,
    referrerRewardMru: a.referrerRewardMru,
    usesCount: a.usesCount,
    totalSalesMru: a.totalSalesMru,
    commissionEarnedMru: a.commissionEarnedMru,
    isActive: a.isActive,
    createdAt: a.createdAt.toISOString(),
  }))

  const formattedCarts: AbandonedCartItem[] = carts.map((c) => ({
    id: c.id,
    customerName: c.customerName,
    customerPhone: c.customerPhone,
    deliveryCity: c.deliveryCity,
    items: Array.isArray(c.items)
      ? (c.items as Array<{ name?: string; qty?: number; variant?: string | null }>)
      : [],
    total: c.total,
    remindedAt: c.remindedAt ? c.remindedAt.toISOString() : null,
    updatedAt: c.updatedAt.toISOString(),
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
        href="/boutique"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <ShoppingBag className="size-3.5" aria-hidden="true" />
        Voir la boutique
      </Link>
    </div>
  )

  return (
    <AppShell
      title="Marketing, Affiliés & Relances"
      subtitle="Codes influenceurs TikTok/Instagram (?ref=...), parrainage et paniers abandonnés WhatsApp"
      actions={headerActions}
    >
      {affOffline || cartOffline ? <DbOfflineBanner /> : null}
      <MarketingClient
        initialAffiliates={formattedAffiliates}
        initialAbandonedCarts={formattedCarts}
        isAdmin={isAdmin}
        shopName={shop?.name || 'Maison B.A.S.S.'}
      />
    </AppShell>
  )
}
