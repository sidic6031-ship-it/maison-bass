import prisma from '@/lib/prisma'

// Fonction pour récupérer tous les produits de la base de données
export async function getProducts() {
  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: 'desc' } // Les plus récents d'abord
    })
    return products
  } catch (error) {
    console.error("Erreur lors de la récupération des produits :", error)
    return []
  }
}