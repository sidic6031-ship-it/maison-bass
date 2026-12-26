'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

export async function processOrder(items: { id: string | number; qty: number }[]) {
  try {
    await prisma.$transaction(async (tx) => {
      for (const item of items) {
        const productId = String(item.id)

        const product = await tx.product.findUnique({
          where: { id: productId },
        })

        if (!product) {
          throw new Error(`Produit introuvable (ID: ${productId})`)
        }

        if (product.stock < item.qty) {
          throw new Error(`Stock insuffisant pour ${product.name}`)
        }

        await tx.product.update({
          where: { id: productId },
          data: {
            stock: product.stock - item.qty,
          },
        })
      }
    })

    // Actualise les caches des pages
    revalidatePath('/stocks')
    revalidatePath('/boutique')
    revalidatePath('/') // Adapte cette route si ton tableau de bord a une autre URL (ex: /admin, /dashboard)

    return { success: true }
  } catch (error: any) {
    console.error('Erreur lors du traitement de la commande :', error)
    return { success: false, error: error.message || 'Erreur inconnue' }
  }
}