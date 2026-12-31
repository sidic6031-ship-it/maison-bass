'use server'

import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import {
  applyVariantDelta,
  inferCategory,
  normalizePhone,
  parseVariants,
  resolveStockWithVariants,
  splitBranchStock,
  toVariantsJson,
  type BranchName,
} from '@/lib/catalog'

type CartItem = {
  id: string
  name: string
  price: number
  quantity: number
  variant?: string | null
}

export interface CheckoutOptions {
  paymentMethod?: string
  branch?: BranchName
  customerId?: string | null
  customerName?: string
  customerPhone?: string
  isCreditSale?: boolean
  amountPaid?: number
  dueDate?: string | null
  paymentReference?: string | null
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
  paymentMethodOrOptions?: string | number | CheckoutOptions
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

  const opts: CheckoutOptions =
    typeof paymentMethodOrOptions === 'object' && paymentMethodOrOptions !== null
      ? paymentMethodOrOptions
      : {
          paymentMethod:
            typeof paymentMethodOrOptions === 'string' ? paymentMethodOrOptions : 'Espèces',
        }

  const branch: BranchName = opts.branch === 'Nouakchott' ? 'Nouakchott' : 'Dakar'
  const rawMethod = (opts.paymentMethod || 'Espèces').trim()
  const paymentMethod = ALLOWED_METHODS.has(rawMethod) ? rawMethod : 'Espèces'

  const cleanPhone = opts.customerPhone ? normalizePhone(opts.customerPhone) : ''
  const cleanName = (opts.customerName || '').trim()

  if (opts.isCreditSale && !opts.customerId && cleanPhone.length < 6) {
    return {
      success: false,
      error:
        'Pour une vente à crédit / tranches, veuillez sélectionner un client ou saisir son numéro WhatsApp.',
    }
  }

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

        const branches = splitBranchStock(
          product.stock,
          product.stockDakar,
          product.stockNouakchott
        )
        const branchAvailable = branch === 'Nouakchott' ? branches.nouakchott : branches.dakar
        const currentVariants = parseVariants(product.variants)
        let nextVariants = currentVariants
        let nextTotalStock = product.stock - item.quantity

        if (currentVariants.length > 0) {
          nextVariants = applyVariantDelta(
            currentVariants,
            item.variant,
            -item.quantity,
            product.name
          )
          nextTotalStock = resolveStockWithVariants(nextTotalStock, nextVariants)
        } else if (product.stock < item.quantity) {
          throw new Error(
            `Stock insuffisant pour ${product.name} (${product.stock} disponible(s)).`
          )
        }

        // Décrémente prioritairement la boutique de la caisse, puis l'autre si ajustement
        let nextDakar = branches.dakar
        let nextNkc = branches.nouakchott
        if (branch === 'Nouakchott') {
          const deductNkc = Math.min(branches.nouakchott, item.quantity)
          nextNkc = Math.max(0, branches.nouakchott - deductNkc)
          const overflow = item.quantity - deductNkc
          if (overflow > 0 && branchAvailable >= 0) {
            nextDakar = Math.max(0, branches.dakar - overflow)
          }
        } else {
          const deductDkr = Math.min(branches.dakar, item.quantity)
          nextDakar = Math.max(0, branches.dakar - deductDkr)
          const overflow = item.quantity - deductDkr
          if (overflow > 0) {
            nextNkc = Math.max(0, branches.nouakchott - overflow)
          }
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
            stock: Math.max(0, nextTotalStock),
            stockDakar: nextDakar,
            stockNouakchott: nextNkc,
            ...(currentVariants.length > 0 ? { variants: toVariantsJson(nextVariants) } : {}),
          },
        })
      }

      let resolvedCustomerId: string | null = opts.customerId || null
      if (!resolvedCustomerId && cleanPhone.length >= 6) {
        const customer = await tx.customer.upsert({
          where: { phone: cleanPhone },
          update: {
            ...(cleanName ? { name: cleanName } : {}),
          },
          create: {
            phone: cleanPhone,
            name: cleanName || `Client ${cleanPhone.slice(-4)}`,
            city: branch,
          },
        })
        resolvedCustomerId = customer.id
      }

      const paidNow = opts.isCreditSale
        ? Math.max(0, Math.min(computedTotal, Math.round(Number(opts.amountPaid || 0))))
        : computedTotal

      const paymentStatus =
        paidNow >= computedTotal - 0.01 ? 'PAID' : paidNow > 0 ? 'PARTIAL' : 'UNPAID'

      const dueDateObj =
        opts.isCreditSale && opts.dueDate ? new Date(opts.dueDate) : null

      const sale = await tx.sale.create({
        data: {
          total: computedTotal,
          costTotal: hasCostCount > 0 ? computedCost : null,
          amountPaid: paidNow,
          paymentStatus,
          dueDate:
            dueDateObj && !Number.isNaN(dueDateObj.getTime()) ? dueDateObj : null,
          paymentMethod,
          source: 'POS',
          branch,
          cashierName,
          customerId: resolvedCustomerId,
          items: verifiedItems,
        },
      })

      if (resolvedCustomerId) {
        const debtAdded = Math.max(0, computedTotal - paidNow)
        await tx.customer.update({
          where: { id: resolvedCustomerId },
          data: {
            totalSpent: { increment: paidNow },
            ...(debtAdded > 0 ? { debtBalance: { increment: debtAdded } } : {}),
          },
        })
      }

      if (paidNow > 0) {
        await tx.paymentTransaction.create({
          data: {
            amount: paidNow,
            currency: paymentMethod === 'Wave' || paymentMethod === 'Orange Money' ? 'XOF' : 'MRU',
            provider: paymentMethod.toUpperCase().replace(/\s+/g, '_'),
            status: 'COMPLETED',
            externalRef: opts.paymentReference?.trim() || null,
            saleId: sale.id,
            customerId: resolvedCustomerId,
          },
        })
      }

      const shortId = sale.id.slice(-6).toUpperCase()
      await tx.movement.createMany({
        data: pendingMovements.map((m) => ({
          type: 'OUT',
          quantity: m.quantity,
          reason: `Vente caisse ${branch} #${shortId} (${paymentMethod}${
            paymentStatus !== 'PAID' ? ' • Crédit' : ''
          })${m.variant ? ` • ${m.variant}` : ''}`,
          productId: m.productId,
        })),
      })

      return sale
    })

    revalidatePath('/caisse')
    revalidatePath('/stocks')
    revalidatePath('/boutique')
    revalidatePath('/historique')
    revalidatePath('/clients')
    revalidatePath('/')

    return {
      success: true,
      saleId: saleRecord.id,
      total: saleRecord.total,
      amountPaid: saleRecord.amountPaid ?? saleRecord.total,
      paymentStatus: saleRecord.paymentStatus,
      paymentMethod: saleRecord.paymentMethod,
      branch: saleRecord.branch,
    }
  } catch (error: any) {
    console.error("Erreur lors de l'encaissement:", error)
    return {
      success: false,
      error: error?.message || 'Impossible de valider la vente.',
    }
  }
}
