import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Création des utilisateurs par défaut...')

  // Mot de passe haché pour l'admin
  const adminPassword = await bcrypt.hash('admin123', 10)
  
  // Mot de passe haché pour le caissier
  const caissePassword = await bcrypt.hash('caisse123', 10)

  // Création / Mise à jour de l'admin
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

  // Création / Mise à jour du caissier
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

  // Création de la boutique par défaut si absente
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

  // Initialisation du catalogue de démonstration uniquement si la table est vide
  const existingProductsCount = await prisma.product.count()
  if (existingProductsCount === 0) {
    await prisma.product.createMany({
      data: [
        {
          name: 'Bazin Riche Homme',
          description: 'Bazin riche de qualité premium, coupe atelier',
          price: 4500,
          stock: 24,
          image_url: '/products/bazin-homme.png',
          shopId: shop.id,
        },
        {
          name: 'Robe Wax Ankara',
          description: 'Robe wax coupe contemporaine Afrique de l’Ouest',
          price: 3200,
          stock: 12,
          image_url: '/products/robe-wax.png',
          shopId: shop.id,
        },
        {
          name: 'Maillot Football',
          description: 'Maillot de sport respirant, finitions brodées',
          price: 1200,
          stock: 8,
          image_url: '/products/maillot-foot.png',
          shopId: shop.id,
        },
        {
          name: 'Sneakers Bleu Marine',
          description: 'Chaussures urbaines confort, pointure standard',
          price: 5200,
          stock: 6,
          image_url: '/products/sneakers.png',
          shopId: shop.id,
        },
        {
          name: 'T-shirt Coton Blanc',
          description: 'Coton épais premium, coupe droite',
          price: 650,
          stock: 30,
          image_url: '/products/tshirt-blanc.png',
          shopId: shop.id,
        },
        {
          name: 'Casquette Marine',
          description: 'Accessoire brodé Maison B.A.S.S.',
          price: 800,
          stock: 15,
          image_url: '/products/casquette.png',
          shopId: shop.id,
        },
      ],
    })
    console.log('Catalogue initial (6 produits) créé avec succès !')
  }

  console.log('Utilisateurs admin, caissier et boutique initialisés avec succès !')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })