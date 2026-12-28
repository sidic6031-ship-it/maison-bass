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
    image_url: '/products/casquette.png',
  },
]

async function main() {
  console.log('Initialisation des comptes et données Phase 1...')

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
      },
    })
  }

  const existingProducts = await prisma.product.findMany()
  if (existingProducts.length === 0) {
    await prisma.product.createMany({
      data: INITIAL_PRODUCTS.map((p) => ({
        name: p.name,
        description: p.description,
        category: p.category,
        price: p.price,
        purchasePrice: p.purchasePrice,
        stock: p.stock,
        variants: p.variants ?? undefined,
        image_url: p.image_url,
        shopId: shop.id,
      })),
    })
    console.log('Catalogue initial (6 produits avec catégories, coûts et variantes) créé !')
  } else {
    // Mise à jour douce (idempotente) des champs Phase 1 manquants sans écraser les stocks existants
    for (const existing of existingProducts) {
      const template = INITIAL_PRODUCTS.find((t) => t.name === existing.name)
      if (!template) continue

      const updates: Record<string, unknown> = {}
      if (!existing.category || existing.category === 'Mode') {
        updates.category = template.category
      }
      if (existing.purchasePrice == null) {
        updates.purchasePrice = template.purchasePrice
      }
      if (existing.variants == null && template.variants && existing.stock > 0) {
        // Répartit proportionnellement le stock actuel sur les variantes connues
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

      if (Object.keys(updates).length > 0) {
        await prisma.product.update({
          where: { id: existing.id },
          data: updates,
        })
      }
    }
    console.log('Catalogue existant enrichi avec catégories, prix d’achat et variantes !')
  }

  console.log('Seed Phase 1 terminé avec succès !')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
