import prisma from '@/lib/prisma'
import { safeDbQuery } from '@/lib/db-safe'
import { inferCategory, parseBundleProductIds, parseVariants } from '@/lib/catalog'
import StorefrontClient, { type ShopConfig } from '@/components/StorefrontClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'La Boutique — Bazin, Maillots & Mode',
  description:
    'Parcourez le catalogue en ligne Maison B.A.S.S. : bazin riche sur-mesure, maillots de sport, robes, chaussures et accessoires. Paiement Wave, Bankily ou WhatsApp.',
}

export default async function BoutiquePage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>
}) {
  const { ref } = await searchParams

  const [{ data: dbProducts }, { data: shop }] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.product.findMany({
          orderBy: { createdAt: 'desc' },
        }),
      []
    ),
    safeDbQuery(() => prisma.shop.findFirst(), null),
  ])

  const formattedProducts = dbProducts.map((p) => ({
    id: p.id,
    name: p.name,
    category: inferCategory(p.name, p.description, p.category),
    price: p.price,
    stock: p.stock,
    variants: parseVariants(p.variants),
    isPreorder: p.isPreorder,
    preorderEndDate: p.preorderEndDate ? p.preorderEndDate.toISOString() : null,
    allowCustomTailoring: p.allowCustomTailoring,
    tailoringSurcharge: p.tailoringSurcharge,
    bundleProductIds: parseBundleProductIds(p.bundleProductIds),
    bundleDiscountPercent: p.bundleDiscountPercent,
    image: p.image_url || '/placeholder.svg',
    description: p.description,
  }))

  const shopConfig: ShopConfig = {
    name: shop?.name || 'Maison B.A.S.S.',
    whatsapp: shop?.whatsapp || '221787173264',
    message: shop?.message || 'Bonjour, je souhaite commander depuis Maison B.A.S.S :',
    defaultCurrency: shop?.currency === 'MRU' ? 'MRU' : 'FCFA',
  }

  return (
    <StorefrontClient
      initialProducts={formattedProducts}
      shopConfig={shopConfig}
      initialRefCode={ref ? ref.trim().toUpperCase() : undefined}
    />
  )
}
