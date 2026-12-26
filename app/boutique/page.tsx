import prisma from '@/lib/prisma'
import { safeDbQuery } from '@/lib/db-safe'
import StorefrontClient from '@/components/StorefrontClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'La Boutique — Bazin, Maillots & Mode',
  description:
    'Parcourez le catalogue en ligne Maison B.A.S.S. : bazin riche, maillots de sport, robes, chaussures et accessoires. Commande rapide sur WhatsApp.',
}

const CATEGORY_RULES: Array<{ category: string; keywords: string[] }> = [
  { category: 'Bazin', keywords: ['bazin', 'boubou', 'getzner', 'dentelle', 'brodé'] },
  { category: 'Maillots', keywords: ['maillot', 'foot', 'sport', 'jersey', 'équipe'] },
  { category: 'Robes', keywords: ['robe', 'wax', 'ankara', 'jupe', 'abaya'] },
  { category: 'T-shirts', keywords: ['t-shirt', 'tshirt', 'polo', 'chemise', 'tee'] },
  { category: 'Chaussures', keywords: ['chaussure', 'sneaker', 'basket', 'sandale', 'pointure', 'mocassin'] },
  { category: 'Accessoires', keywords: ['casquette', 'sac', 'ceinture', 'bonnet', 'écharpe', 'montre'] },
]

/**
 * Déduit la catégorie catalogue à partir du nom et de la description du produit MySQL.
 */
function inferCategory(name: string, description: string | null): string {
  const haystack = `${name} ${description ?? ''}`.toLowerCase()
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return rule.category
    }
  }
  return 'Mode'
}

export default async function BoutiquePage() {
  const { data: dbProducts } = await safeDbQuery(
    () =>
      prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    []
  )

  const formattedProducts = dbProducts.map((p) => ({
    id: p.id,
    name: p.name,
    category: inferCategory(p.name, p.description),
    price: p.price,
    stock: p.stock,
    image: p.image_url || '/placeholder.svg',
    description: p.description,
  }))

  return <StorefrontClient initialProducts={formattedProducts} />
}
