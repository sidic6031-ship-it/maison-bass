import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const INITIAL_PRODUCTS = [
  {
    name: 'Bazin Riche Homme',
    description: 'Bazin riche de qualité premium, coupe atelier',
    category: 'Bazin',
    price: 4500,
    purchasePrice: 2800,
    stock: 24,
    variants: [
      { label: 'M', stock: 8 },
      { label: 'L', stock: 10 },
      { label: 'XL', stock: 6 },
    ],
    allowCustomTailoring: true,
    tailoringSurcharge: 1200,
    bundleDiscountPercent: 10,
    image_url: '/products/bazin-homme.png',
  },
  {
    name: 'Robe Wax Ankara',
    description: 'Robe wax coupe contemporaine Afrique de l’Ouest',
    category: 'Robes',
    price: 3200,
    purchasePrice: 1900,
    stock: 12,
    variants: [
      { label: 'S', stock: 3 },
      { label: 'M', stock: 5 },
      { label: 'L', stock: 4 },
    ],
    allowCustomTailoring: true,
    tailoringSurcharge: 800,
    bundleDiscountPercent: 10,
    image_url: '/products/robe-wax.png',
  },
  {
    name: 'Maillot Football',
    description: 'Maillot de sport respirant, finitions brodées',
    category: 'Maillots',
    price: 1200,
    purchasePrice: 700,
    stock: 8,
    variants: [
      { label: 'M', stock: 3 },
      { label: 'L', stock: 3 },
      { label: 'XL', stock: 2 },
    ],
    allowCustomTailoring: false,
    tailoringSurcharge: 0,
    bundleDiscountPercent: 10,
    image_url: '/products/maillot-foot.png',
  },
  {
    name: 'Sneakers Bleu Marine',
    description: 'Chaussures urbaines confort, pointure standard',
    category: 'Chaussures',
    price: 5200,
    purchasePrice: 3400,
    stock: 6,
    variants: [
      { label: '41', stock: 2 },
      { label: '42', stock: 2 },
      { label: '43', stock: 2 },
    ],
    allowCustomTailoring: false,
    tailoringSurcharge: 0,
    bundleDiscountPercent: 10,
    image_url: '/products/sneakers.png',
  },
  {
    name: 'T-shirt Coton Blanc',
    description: 'Coton épais premium, coupe droite',
    category: 'T-shirts',
    price: 650,
    purchasePrice: 350,
    stock: 30,
    variants: [
      { label: 'S', stock: 8 },
      { label: 'M', stock: 12 },
      { label: 'L', stock: 10 },
    ],
    allowCustomTailoring: false,
    tailoringSurcharge: 0,
    bundleDiscountPercent: 10,
    image_url: '/products/tshirt-blanc.png',
  },
  {
    name: 'Casquette Marine',
    description: 'Accessoire brodé Maison B.A.S.S.',
    category: 'Accessoires',
    price: 800,
    purchasePrice: 400,
    stock: 15,
    variants: null,
    allowCustomTailoring: false,
    tailoringSurcharge: 0,
    bundleDiscountPercent: 10,
    image_url: '/products/casquette.png',
  },
]

async function main() {
  console.log('Initialisation des comptes et données Phase 3...')

  const adminPassword = await bcrypt.hash('admin123', 10)
  const caissePassword = await bcrypt.hash('caisse123', 10)

  await prisma.user.upsert({
    where: { email: 'admin@maisonbass.com' },
    update: {},
    create: {
      email: 'admin@maisonbass.com',
      name: 'Administrateur',
      password: adminPassword,
      role: 'admin',
    },
  })

  await prisma.user.upsert({
    where: { email: 'caisse@maisonbass.com' },
    update: {},
    create: {
      email: 'caisse@maisonbass.com',
      name: 'Caissier',
      password: caissePassword,
      role: 'caissier',
    },
  })

  let shop = await prisma.shop.findFirst()
  if (!shop) {
    shop = await prisma.shop.create({
      data: {
        name: 'Maison B.A.S.S.',
        whatsapp: '221787173264',
        message: 'Bonjour, je souhaite commander depuis Maison B.A.S.S :',
        currency: 'XOF',
        waveNumber: '787173264',
        bankilyPhone: '41023581',
      },
    })
  } else if (!shop.waveNumber || !shop.bankilyPhone) {
    shop = await prisma.shop.update({
      where: { id: shop.id },
      data: {
        waveNumber: shop.waveNumber || '787173264',
        bankilyPhone: shop.bankilyPhone || '41023581',
      },
    })
  }

  const existingProducts = await prisma.product.findMany()
  if (existingProducts.length === 0) {
    await prisma.product.createMany({
      data: INITIAL_PRODUCTS.map((p) => {
        const dakar = Math.ceil(p.stock * 0.6)
        const nkc = p.stock - dakar
        return {
          name: p.name,
          description: p.description,
          category: p.category,
          price: p.price,
          purchasePrice: p.purchasePrice,
          stock: p.stock,
          stockDakar: dakar,
          stockNouakchott: nkc,
          stockTransit: 0,
          variants: p.variants ?? undefined,
          allowCustomTailoring: p.allowCustomTailoring,
          tailoringSurcharge: p.tailoringSurcharge,
          bundleDiscountPercent: p.bundleDiscountPercent,
          image_url: p.image_url,
          shopId: shop.id,
        }
      }),
    })
  } else {
    for (const existing of existingProducts) {
      const template = INITIAL_PRODUCTS.find((t) => t.name === existing.name)
      const updates: Record<string, unknown> = {}

      if (template) {
        if (!existing.category || existing.category === 'Mode') {
          updates.category = template.category
        }
        if (existing.purchasePrice == null) {
          updates.purchasePrice = template.purchasePrice
        }
        if (existing.variants == null && template.variants && existing.stock > 0) {
          const templateTotal = template.variants.reduce((sum, v) => sum + v.stock, 0)
          if (existing.stock === templateTotal) {
            updates.variants = template.variants
          } else {
            const labels = template.variants.map((v) => v.label)
            const per = Math.floor(existing.stock / labels.length)
            const rem = existing.stock % labels.length
            updates.variants = labels.map((label, idx) => ({
              label,
              stock: per + (idx < rem ? 1 : 0),
            }))
          }
        }
        if (template.allowCustomTailoring && !existing.allowCustomTailoring) {
          updates.allowCustomTailoring = true
          updates.tailoringSurcharge = template.tailoringSurcharge
        }
      }

      // Répartition multi-entrepôts Dakar / Nouakchott si encore à 0
      if (existing.stockDakar === 0 && existing.stockNouakchott === 0 && existing.stock > 0) {
        const dakar = Math.ceil(existing.stock * 0.6)
        updates.stockDakar = dakar
        updates.stockNouakchott = existing.stock - dakar
      }

      if (Object.keys(updates).length > 0) {
        await prisma.product.update({
          where: { id: existing.id },
          data: updates,
        })
      }
    }
  }

  // Lier les packs "Compléter le look" par défaut si encore vides
  const refreshed = await prisma.product.findMany()
  const byName = new Map(refreshed.map((p) => [p.name, p]))
  const bazin = byName.get('Bazin Riche Homme')
  const sneakers = byName.get('Sneakers Bleu Marine')
  const casquette = byName.get('Casquette Marine')
  const robe = byName.get('Robe Wax Ankara')
  const maillot = byName.get('Maillot Football')

  if (bazin && bazin.bundleProductIds == null && sneakers && casquette) {
    await prisma.product.update({
      where: { id: bazin.id },
      data: { bundleProductIds: [sneakers.id, casquette.id], bundleDiscountPercent: 10 },
    })
  }
  if (maillot && maillot.bundleProductIds == null && sneakers && casquette) {
    await prisma.product.update({
      where: { id: maillot.id },
      data: { bundleProductIds: [casquette.id, sneakers.id], bundleDiscountPercent: 10 },
    })
  }
  if (robe && robe.bundleProductIds == null && sneakers) {
    await prisma.product.update({
      where: { id: robe.id },
      data: { bundleProductIds: [sneakers.id], bundleDiscountPercent: 10 },
    })
  }

  // Code promo / affilié de démonstration si aucun code existant
  const affiliatesCount = await prisma.affiliateCode.count()
  if (affiliatesCount === 0) {
    await prisma.affiliateCode.create({
      data: {
        code: 'BASS10',
        ownerName: 'Maison B.A.S.S. VIP',
        type: 'INFLUENCER',
        discountPercent: 10,
        commissionPercent: 5,
        referrerRewardMru: 0,
        isActive: true,
      },
    })
  }

  console.log('Seed Phase 3 terminé avec succès !')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
