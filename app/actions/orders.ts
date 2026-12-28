'use server'

import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import {
  applyVariantDelta,
  parseVariants,
  resolveStockWithVariants,
  toVariantsJson,
  type OrderStatus,
} from '@/lib/catalog'

interface StoredOrderItem {
  id?: string
  name?: string
  category?: string
  variant?: string | null
  price?: number
  purchasePrice?: number | null
  qty?: number
  quantity?: number
}

function parseOrderItems(raw: unknown): StoredOrderItem[] {
  if (Array.isArray(raw)) return raw as StoredOrderItem[]
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as StoredOrderItem[]) : []
    } catch {
      return []
    }
  }
  return []
}

function revalidateOrderPaths() {
  revalidatePath('/historique')
  revalidatePath('/stocks')
  revalidatePath('/caisse')
  revalidatePath('/boutique')
  revalidatePath('/')
}

/**
 * Met à jour le statut d'une commande en ligne (/boutique) :
 * - CONFIRMED / DELIVERED : génère ou met à jour la vente officielle `Sale` dans le CA
 * - CANCELLED : réintègre automatiquement les stocks/variantes et journalise un `Movement` IN
 */
export async function updateOrderStatusAction(
  orderId: string,
  nextStatus: Exclude<OrderStatus, 'PENDING'>,
  confirmedPaymentMethod?: string
) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const cashierName =
    cookieStore.get('session_user_name')?.value ||
    (role === 'admin' ? 'Administrateur' : 'Caissier')

  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } })
      if (!order) {
        throw new Error('Commande introuvable.')
      }

      if (order.status === 'CANCELLED') {
        throw new Error('Cette commande a déjà été annulée et son stock a été réintégré.')
      }

      const items = parseOrderItems(order.items)
      const effectiveMethod = (confirmedPaymentMethod || order.paymentMethod || 'WhatsApp').trim()

      if (nextStatus === 'CANCELLED') {
        // Réintégration atomique du stock et des variantes
        for (const item of items) {
          const qty = Math.floor(Number(item.quantity ?? item.qty ?? 0))
          if (!item.id || qty <= 0) continue

          const product = await tx.product.findUnique({ where: { id: String(item.id) } })
          if (!product) continue

          const currentVariants = parseVariants(product.variants)
          const nextVariants =
            currentVariants.length > 0
              ? applyVariantDelta(currentVariants, item.variant, qty, product.name)
              : []
          const nextStock =
            currentVariants.length > 0
              ? resolveStockWithVariants(product.stock + qty, nextVariants)
              : product.stock + qty

          await tx.product.update({
            where: { id: product.id },
            data: {
              stock: nextStock,
              ...(currentVariants.length > 0 ? { variants: toVariantsJson(nextVariants) } : {}),
            },
          })

          await tx.movement.create({
            data: {
              type: 'IN',
              quantity: qty,
              reason: `Annulation commande #${order.orderNumber}${item.variant ? ` • ${item.variant}` : ''}`,
              productId: product.id,
            },
          })
        }

        // Si une vente officielle avait déjà été générée, on la retire du CA
        if (order.saleId) {
          await tx.sale.deleteMany({ where: { id: order.saleId } })
        }

        await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'CANCELLED',
            saleId: null,
          },
        })
        return
      }

      // CONFIRMED ou DELIVERED : créer (ou mettre à jour) la Sale officielle
      let saleId = order.saleId
      if (!saleId) {
        let computedCost = 0
        let hasCost = false
        const normalizedSaleItems = []

        for (const item of items) {
          const qty = Math.floor(Number(item.quantity ?? item.qty ?? 0))
          let purchasePrice = item.purchasePrice ?? null
          if (purchasePrice == null && item.id) {
            const p = await tx.product.findUnique({
              where: { id: String(item.id) },
              select: { purchasePrice: true },
            })
            purchasePrice = p?.purchasePrice ?? null
          }
          if (purchasePrice != null) {
            computedCost += purchasePrice * qty
            hasCost = true
          }
          normalizedSaleItems.push({
            id: item.id,
            name: item.name || 'Article',
            category: item.category || 'Boutique',
            variant: item.variant ?? null,
            price: Number(item.price || 0),
            purchasePrice,
            quantity: qty,
          })
        }

        const sale = await tx.sale.create({
          data: {
            total: order.total,
            costTotal: hasCost ? computedCost : null,
            paymentMethod: effectiveMethod,
            source: 'ONLINE',
            cashierName: `${order.customerName} (${cashierName})`,
            items: normalizedSaleItems,
          },
        })
        saleId = sale.id
      } else if (confirmedPaymentMethod) {
        await tx.sale.update({
          where: { id: saleId },
          data: { paymentMethod: effectiveMethod },
        })
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          paymentMethod: effectiveMethod,
          saleId,
        },
      })
    })

    revalidateOrderPaths()
    return { success: true }
  } catch (error: any) {
    console.error('Erreur mise à jour commande:', error)
    return { success: false, error: error?.message || 'Impossible de mettre à jour la commande.' }
  }
}
