'use server'

import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import {
  applyVariantDelta,
  inferCategory,
  parseVariants,
  resolveStockWithVariants,
  toVariantsJson,
} from '@/lib/catalog'

type CartItem = {
  id: string
  name: string
  price: number
  quantity: number
  variant?: string | null
}

const ALLOWED_METHODS = new Set([
  'Espèces',
  'Wave',
  'Orange Money',
  'Bankily',
  'Carte',
])

export async function checkoutAction(
  cart: CartItem[],
  paymentMethodOrLegacyTotal?: string | number
) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }
  if (!Array.isArray(cart) || cart.length === 0) {
    return { success: false, error: 'Le panier est vide.' }
  }

  const cashierName =
    cookieStore.get('session_user_name')?.value ||
    (role === 'admin' ? 'Administrateur' : 'Caissier')

  const rawMethod =
    typeof paymentMethodOrLegacyTotal === 'string' ? paymentMethodOrLegacyTotal.trim() : 'Espèces'
  const paymentMethod = ALLOWED_METHODS.has(rawMethod) ? rawMethod : 'Espèces'

  try {
    const saleRecord = await prisma.$transaction(async (tx) => {
      let computedTotal = 0
      let computedCost = 0
      let hasCostCount = 0

      const verifiedItems: Array<{
        id: string
        name: string
        category: string
        variant: string | null
        price: number
        purchasePrice: number | null
        quantity: number
      }> = []

      const pendingMovements: Array<{
        productId: string
        quantity: number
        variant: string | null
      }> = []

      // 1. Vérification des stocks + variantes et calcul sécurisé du total et coût côté serveur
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

        const currentVariants = parseVariants(product.variants)
        let nextVariants = currentVariants
        let nextStock = product.stock - item.quantity

        if (currentVariants.length > 0) {
          nextVariants = applyVariantDelta(
            currentVariants,
            item.variant,
            -item.quantity,
            product.name
          )
          nextStock = resolveStockWithVariants(nextStock, nextVariants)
        } else if (product.stock < item.quantity) {
          throw new Error(
            `Stock insuffisant pour ${product.name} (${product.stock} disponible(s)).`
          )
        }

        computedTotal += product.price * item.quantity
        if (product.purchasePrice != null) {
          computedCost += product.purchasePrice * item.quantity
          hasCostCount += 1
        }

        verifiedItems.push({
          id: product.id,
          name: product.name,
          category: inferCategory(product.name, product.description, product.category),
          variant: item.variant ? String(item.variant).trim() : null,
          price: product.price,
          purchasePrice: product.purchasePrice ?? null,
          quantity: item.quantity,
        })

        pendingMovements.push({
          productId: product.id,
          quantity: item.quantity,
          variant: item.variant ? String(item.variant).trim() : null,
        })

        await tx.product.update({
          where: { id: product.id },
          data: {
            stock: nextStock,
            ...(currentVariants.length > 0 ? { variants: toVariantsJson(nextVariants) } : {}),
          },
        })
      }

      // 2. Création de la vente officielle avec moyen de paiement, canal et coût de revient
      const sale = await tx.sale.create({
        data: {
          total: computedTotal,
          costTotal: hasCostCount > 0 ? computedCost : null,
          paymentMethod,
          source: 'POS',
          cashierName,
          items: verifiedItems,
        },
      })

      // 3. Traçabilité des sorties dans la table Movement
      const shortId = sale.id.slice(-6).toUpperCase()
      await tx.movement.createMany({
        data: pendingMovements.map((m) => ({
          type: 'OUT',
          quantity: m.quantity,
          reason: `Vente caisse #${shortId} (${paymentMethod})${m.variant ? ` • ${m.variant}` : ''}`,
          productId: m.productId,
        })),
      })

      return sale
    })

    // 4. Rafraîchissement du cache de toutes les pages impactées
    revalidatePath('/caisse')
    revalidatePath('/stocks')
    revalidatePath('/boutique')
    revalidatePath('/historique')
    revalidatePath('/')

    return {
      success: true,
      saleId: saleRecord.id,
      total: saleRecord.total,
      paymentMethod: saleRecord.paymentMethod,
    }
  } catch (error: any) {
    console.error("Erreur lors de l'encaissement:", error)
    return {
      success: false,
      error: error?.message || 'Impossible de valider la vente.',
    }
  }
}
