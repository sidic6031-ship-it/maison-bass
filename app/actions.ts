'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import {
  applyVariantDelta,
  buildReferralCode,
  inferCategory,
  normalizePhone,
  parseBundleProductIds,
  parseMeasurements,
  parseVariants,
  resolveBranchFromCity,
  resolveStockWithVariants,
  splitBranchStock,
  toVariantsJson,
  type TailoringMeasurements,
} from '@/lib/catalog'

export interface StorefrontOrderItemInput {
  id: string | number
  qty: number
  variant?: string | null
  isCustomTailoring?: boolean
}

export interface StorefrontOrderPayload {
  items: StorefrontOrderItemInput[]
  customerName?: string
  customerPhone?: string
  deliveryCity?: string
  currency?: 'MRU' | 'FCFA'
  paymentMethod?: string
  affiliateCode?: string | null
  abandonedCartKey?: string | null
  tailoringDetails?: TailoringMeasurements | null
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
  const rawPhone = (normalizedPayload.customerPhone || '').trim()
  const cleanPhone = rawPhone ? normalizePhone(rawPhone) : ''
  const deliveryCity = (normalizedPayload.deliveryCity || '').trim() || 'Dakar'
  const branch = resolveBranchFromCity(deliveryCity)
  const currency = normalizedPayload.currency === 'FCFA' ? 'FCFA' : 'MRU'
  const paymentMethod = (normalizedPayload.paymentMethod || '').trim() || 'WhatsApp'
  const cleanMeasurements = parseMeasurements(normalizedPayload.tailoringDetails)
  const rawAffiliateCode = (normalizedPayload.affiliateCode || '').trim().toUpperCase()

  try {
    const orderResult = await prisma.$transaction(async (tx) => {
      const orderNumber = generateOrderNumber()
      let subtotal = 0

      const cartProductIds = new Set(items.map((it) => String(it.id)))
      const dbProductsMap = new Map<string, Awaited<ReturnType<typeof tx.product.findUnique>>>()

      for (const id of cartProductIds) {
        const p = await tx.product.findUnique({ where: { id } })
        if (!p) {
          throw new Error(`Produit introuvable (ID: ${id})`)
        }
        dbProductsMap.set(id, p)
      }

      const bundleDiscountMap = new Map<string, number>()
      for (const p of dbProductsMap.values()) {
        if (!p) continue
        const linked = parseBundleProductIds(p.bundleProductIds)
        const discountPct = Math.min(50, Math.max(0, p.bundleDiscountPercent || 0))
        if (discountPct <= 0) continue
        for (const companionId of linked) {
          if (cartProductIds.has(companionId) && companionId !== p.id) {
            bundleDiscountMap.set(
              companionId,
              Math.max(bundleDiscountMap.get(companionId) ?? 0, discountPct)
            )
          }
        }
      }

      const verifiedItems: Array<{
        id: string
        name: string
        category: string
        variant: string | null
        price: number
        purchasePrice: number | null
        isCustomTailoring: boolean
        tailoringSurcharge: number
        bundleDiscountPercent: number
        isPreorder: boolean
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
        const isPreorder = Boolean(product.isPreorder)
        const branches = splitBranchStock(
          product.stock,
          product.stockDakar,
          product.stockNouakchott
        )

        let nextDakar = branches.dakar
        let nextNkc = branches.nouakchott
        if (branch === 'Nouakchott') {
          const deductNkc = Math.min(branches.nouakchott, qty)
          nextNkc = Math.max(0, branches.nouakchott - deductNkc)
          const overflow = qty - deductNkc
          if (overflow > 0) nextDakar = Math.max(0, branches.dakar - overflow)
        } else {
          const deductDkr = Math.min(branches.dakar, qty)
          nextDakar = Math.max(0, branches.dakar - deductDkr)
          const overflow = qty - deductDkr
          if (overflow > 0) nextNkc = Math.max(0, branches.nouakchott - overflow)
        }

        if (currentVariants.length > 0) {
          const targetLabel = (item.variant || '').trim()
          const targetVariant = targetLabel
            ? currentVariants.find((v) => v.label.toLowerCase() === targetLabel.toLowerCase())
            : currentVariants.find((v) => v.stock >= qty) || currentVariants[0]

          if (isPreorder && targetVariant && targetVariant.stock < qty) {
            const nextVariants = currentVariants.map((v) =>
              v.label === targetVariant.label ? { ...v, stock: Math.max(0, v.stock - qty) } : v
            )
            const nextStock = resolveStockWithVariants(0, nextVariants)
            await tx.product.update({
              where: { id: productId },
              data: {
                stock: nextStock,
                stockDakar: nextDakar,
                stockNouakchott: nextNkc,
                variants: toVariantsJson(nextVariants),
              },
            })
          } else {
            const nextVariants = applyVariantDelta(
              currentVariants,
              item.variant,
              -qty,
              product.name
            )
            const nextStock = resolveStockWithVariants(product.stock - qty, nextVariants)
            await tx.product.update({
              where: { id: productId },
              data: {
                stock: nextStock,
                stockDakar: nextDakar,
                stockNouakchott: nextNkc,
                variants: toVariantsJson(nextVariants),
              },
            })
          }
        } else if (product.stock >= qty) {
          await tx.product.update({
            where: { id: productId },
            data: {
              stock: product.stock - qty,
              stockDakar: nextDakar,
              stockNouakchott: nextNkc,
            },
          })
        } else if (isPreorder) {
          await tx.product.update({
            where: { id: productId },
            data: { stock: 0, stockDakar: 0, stockNouakchott: 0 },
          })
        } else {
          throw new Error(
            `Stock insuffisant pour ${product.name} (${product.stock} disponible(s)).`
          )
        }

        const customRequested =
          Boolean(item.isCustomTailoring) && Boolean(product.allowCustomTailoring)
        const surcharge = customRequested ? Math.max(0, product.tailoringSurcharge || 0) : 0
        const packDiscount = bundleDiscountMap.get(product.id) ?? 0
        const discountedUnitPrice =
          packDiscount > 0
            ? Math.round(product.price * (1 - packDiscount / 100))
            : product.price
        const finalUnitTotal = discountedUnitPrice + surcharge

        await tx.movement.create({
          data: {
            type: 'OUT',
            quantity: qty,
            reason: `${isPreorder ? 'Précommande' : 'Commande'} ${branch} #${orderNumber}${
              item.variant ? ` (${item.variant})` : ''
            }${customRequested ? ' • Sur-mesure' : ''}`,
            productId: product.id,
          },
        })

        subtotal += finalUnitTotal * qty
        verifiedItems.push({
          id: product.id,
          name: product.name,
          category: inferCategory(product.name, product.description, product.category),
          variant: item.variant ? String(item.variant).trim() : null,
          price: discountedUnitPrice,
          purchasePrice: product.purchasePrice ?? null,
          isCustomTailoring: customRequested,
          tailoringSurcharge: surcharge,
          bundleDiscountPercent: packDiscount,
          isPreorder,
          qty,
          quantity: qty,
        })
      }

      // Application code affilié / parrainage si actif
      let appliedCode: string | null = null
      let discountAmount = 0
      if (rawAffiliateCode) {
        const promo = await tx.affiliateCode.findUnique({
          where: { code: rawAffiliateCode },
        })
        if (promo && promo.isActive && promo.ownerPhone !== cleanPhone) {
          appliedCode = promo.code
          discountAmount = Math.round(subtotal * (promo.discountPercent / 100))
        }
      }
      const finalTotal = Math.max(0, subtotal - discountAmount)

      // Upsert CRM Client + attribution d'un code parrainage personnel réutilisable
      let customerId: string | null = null
      let personalReferralCode: string | null = null
      if (cleanPhone.length >= 6) {
        const existingCustomer = await tx.customer.findUnique({
          where: { phone: cleanPhone },
        })

        if (existingCustomer) {
          personalReferralCode =
            existingCustomer.referralCode || buildReferralCode(customerName || cleanPhone)
          const updated = await tx.customer.update({
            where: { id: existingCustomer.id },
            data: {
              ...(customerName && customerName !== 'Client Boutique'
                ? { name: customerName }
                : {}),
              city: deliveryCity,
              referralCode: personalReferralCode,
              ...(cleanMeasurements
                ? { measurements: cleanMeasurements as unknown as Prisma.InputJsonValue }
                : {}),
            },
          })
          customerId = updated.id
        } else {
          personalReferralCode = buildReferralCode(customerName || cleanPhone)
          const created = await tx.customer.create({
            data: {
              phone: cleanPhone,
              name: customerName,
              city: deliveryCity,
              referralCode: personalReferralCode,
              measurements: cleanMeasurements
                ? (cleanMeasurements as unknown as Prisma.InputJsonValue)
                : undefined,
            },
          })
          customerId = created.id
        }

        // Enregistre le code parrainage personnel dans AffiliateCode s'il n'existe pas encore
        if (personalReferralCode) {
          await tx.affiliateCode.upsert({
            where: { code: personalReferralCode },
            update: {},
            create: {
              code: personalReferralCode,
              ownerName: customerName,
              ownerPhone: cleanPhone,
              type: 'REFERRAL',
              discountPercent: 10,
              commissionPercent: 0,
              referrerRewardMru: 500,
              isActive: true,
            },
          })
        }
      }

      if (normalizedPayload.abandonedCartKey) {
        await tx.abandonedCart.updateMany({
          where: { sessionKey: normalizedPayload.abandonedCartKey },
          data: { recovered: true },
        })
      } else if (cleanPhone.length >= 6) {
        await tx.abandonedCart.updateMany({
          where: { customerPhone: cleanPhone, recovered: false },
          data: { recovered: true },
        })
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          customerName,
          customerPhone: rawPhone || null,
          customerId,
          deliveryCity,
          branch,
          currency,
          paymentMethod,
          status: 'PENDING',
          paymentStatus: 'UNPAID',
          total: finalTotal,
          discountAmount,
          affiliateCode: appliedCode,
          tailoringDetails: cleanMeasurements
            ? (cleanMeasurements as unknown as Prisma.InputJsonValue)
            : undefined,
          items: verifiedItems as unknown as Prisma.InputJsonValue,
        },
      })

      return { order, personalReferralCode }
    })

    revalidatePath('/stocks')
    revalidatePath('/boutique')
    revalidatePath('/caisse')
    revalidatePath('/historique')
    revalidatePath('/clients')
    revalidatePath('/marketing')
    revalidatePath('/')

    return {
      success: true,
      orderId: orderResult.order.id,
      orderNumber: orderResult.order.orderNumber,
      total: orderResult.order.total,
      discountAmount: orderResult.order.discountAmount,
      personalReferralCode: orderResult.personalReferralCode,
      paymentUrl: `/paiement/${orderResult.order.orderNumber}`,
    }
  } catch (error: any) {
    console.error('Erreur lors du traitement de la commande :', error)
    return { success: false, error: error.message || 'Erreur inconnue' }
  }
}
