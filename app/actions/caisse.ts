'use server'

import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

type CartItem = {
  id: string
  name: string
  price: number
  quantity: number
}

export async function checkoutAction(cart: CartItem[], _clientTotal?: number) {
  const role = (await cookies()).get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }
  if (!Array.isArray(cart) || cart.length === 0) {
    return { success: false, error: 'Le panier est vide.' }
  }

  try {
    const saleRecord = await prisma.$transaction(async (tx) => {
      let computedTotal = 0
      const verifiedItems: CartItem[] = []

      // 1. Vérification des stocks et calcul sécurisé du total côté serveur
      for (const item of cart) {
        if (!item.quantity || item.quantity <= 0) {
          throw new Error(`Quantité invalide pour ${item.name}.`)
        }

        const product = await tx.product.findUnique({
          where: { id: item.id },
        })

        if (!product) {
          throw new Error(`Produit introuvable : ${item.name}`)
        }

        if (product.stock < item.quantity) {
          throw new Error(
            `Stock insuffisant pour ${product.name} (${product.stock} disponible(s)).`
          )
        }

        computedTotal += product.price * item.quantity
        verifiedItems.push({
          id: product.id,
          name: product.name,
          price: product.price,
          quantity: item.quantity,
        })

        await tx.product.update({
          where: { id: product.id },
          data: {
            stock: {
              decrement: item.quantity,
            },
          },
        })
      }

      // 2. Création de la vente avec le total vérifié
      return tx.sale.create({
        data: {
          total: computedTotal,
          items: JSON.stringify(verifiedItems),
        },
      })
    })

    // 3. Rafraîchissement du cache de toutes les pages impactées
    revalidatePath('/caisse')
    revalidatePath('/stocks')
    revalidatePath('/boutique')
    revalidatePath('/historique')
    revalidatePath('/')

    return {
      success: true,
      saleId: saleRecord.id,
      total: saleRecord.total,
    }
  } catch (error: any) {
    console.error("Erreur lors de l'encaissement:", error)
    return {
      success: false,
      error: error?.message || "Impossible de valider la vente.",
    }
  }
}
