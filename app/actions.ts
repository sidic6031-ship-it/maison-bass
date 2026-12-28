'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import {
  applyVariantDelta,
  inferCategory,
  parseVariants,
  resolveStockWithVariants,
  toVariantsJson,
} from '@/lib/catalog'

export interface StorefrontOrderItemInput {
  id: string | number
  qty: number
  variant?: string | null
}

export interface StorefrontOrderPayload {
  items: StorefrontOrderItemInput[]
  customerName?: string
  customerPhone?: string
  deliveryCity?: string
  currency?: 'MRU' | 'FCFA'
  paymentMethod?: string
}

function generateOrderNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4)
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5)
  return `MBS-${stamp}${rand}`
}

export async function processOrder(
  payload: StorefrontOrderPayload | StorefrontOrderItemInput[]
) {
  const normalizedPayload: StorefrontOrderPayload = Array.isArray(payload)
    ? { items: payload }
    : payload

  const items = normalizedPayload.items ?? []
  if (!Array.isArray(items) || items.length === 0) {
    return { success: false, error: 'Votre panier est vide.' }
  }

  const customerName = (normalizedPayload.customerName || '').trim() || 'Client Boutique'
  const customerPhone = (normalizedPayload.customerPhone || '').trim() || null
  const deliveryCity = (normalizedPayload.deliveryCity || '').trim() || 'Dakar'
  const currency = normalizedPayload.currency === 'FCFA' ? 'FCFA' : 'MRU'
  const paymentMethod = (normalizedPayload.paymentMethod || '').trim() || 'WhatsApp'

  try {
    const orderRecord = await prisma.$transaction(async (tx) => {
      const orderNumber = generateOrderNumber()
      let computedTotal = 0

      const verifiedItems: Array<{
        id: string
        name: string
        category: string
        variant: string | null
        price: number
        purchasePrice: number | null
        qty: number
        quantity: number
      }> = []

      for (const item of items) {
        const productId = String(item.id)
        const qty = Math.floor(Number(item.qty))

        if (!qty || qty <= 0) {
          throw new Error('Quantité invalide dans le panier.')
        }

        const product = await tx.product.findUnique({
          where: { id: productId },
        })

        if (!product) {
          throw new Error(`Produit introuvable (ID: ${productId})`)
        }

        const currentVariants = parseVariants(product.variants)
        let nextVariants = currentVariants
        let nextStock = product.stock - qty

        if (currentVariants.length > 0) {
          nextVariants = applyVariantDelta(
            currentVariants,
            item.variant,
            -qty,
            product.name
          )
          nextStock = resolveStockWithVariants(nextStock, nextVariants)
        } else if (product.stock < qty) {
          throw new Error(
            `Stock insuffisant pour ${product.name} (${product.stock} disponible(s)).`
          )
        }

        await tx.product.update({
          where: { id: productId },
          data: {
            stock: nextStock,
            ...(currentVariants.length > 0 ? { variants: toVariantsJson(nextVariants) } : {}),
          },
        })

        await tx.movement.create({
          data: {
            type: 'OUT',
            quantity: qty,
            reason: `Commande en ligne #${orderNumber}${item.variant ? ` (${item.variant})` : ''}`,
            productId: product.id,
          },
        })

        computedTotal += product.price * qty
        verifiedItems.push({
          id: product.id,
          name: product.name,
          category: inferCategory(product.name, product.description, product.category),
          variant: item.variant ? String(item.variant).trim() : null,
          price: product.price,
          purchasePrice: product.purchasePrice ?? null,
          qty,
          quantity: qty,
        })
      }

      return tx.order.create({
        data: {
          orderNumber,
          customerName,
          customerPhone,
          deliveryCity,
          currency,
          paymentMethod,
          status: 'PENDING',
          total: computedTotal,
          items: verifiedItems,
        },
      })
    })

    revalidatePath('/stocks')
    revalidatePath('/boutique')
    revalidatePath('/caisse')
    revalidatePath('/historique')
    revalidatePath('/')

    return {
      success: true,
      orderId: orderRecord.id,
      orderNumber: orderRecord.orderNumber,
      total: orderRecord.total,
    }
  } catch (error: any) {
    console.error('Erreur lors du traitement de la commande :', error)
    return { success: false, error: error.message || 'Erreur inconnue' }
  }
}
