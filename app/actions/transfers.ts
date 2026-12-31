'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { splitBranchStock, type BranchName } from '@/lib/catalog'

function revalidateInventoryPaths() {
  revalidatePath('/stocks')
  revalidatePath('/caisse')
  revalidatePath('/boutique')
  revalidatePath('/')
}

export async function createStockTransferAction(input: {
  productId: string
  fromBranch: BranchName
  toBranch: BranchName
  quantity: number
  note?: string
}) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }
  const userName =
    cookieStore.get('session_user_name')?.value ||
    (role === 'admin' ? 'Administrateur' : 'Caissier')

  const qty = Math.floor(Number(input.quantity || 0))
  if (Number.isNaN(qty) || qty <= 0) {
    return { success: false, error: 'La quantité à transférer doit être supérieure à 0.' }
  }
  if (input.fromBranch === input.toBranch) {
    return { success: false, error: 'La boutique source et destination doivent être différentes.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: input.productId } })
      if (!product) throw new Error('Produit introuvable.')

      const { dakar, nouakchott } = splitBranchStock(
        product.stock,
        product.stockDakar,
        product.stockNouakchott
      )

      const availableAtSource = input.fromBranch === 'Dakar' ? dakar : nouakchott
      if (availableAtSource < qty) {
        throw new Error(
          `Stock insuffisant à ${input.fromBranch} (${availableAtSource} disponible(s)).`
        )
      }

      const nextDakar = input.fromBranch === 'Dakar' ? dakar - qty : dakar
      const nextNkc = input.fromBranch === 'Nouakchott' ? nouakchott - qty : nouakchott
      const nextTransit = Math.max(0, product.stockTransit) + qty
      const nextAvailableTotal = nextDakar + nextNkc

      await tx.product.update({
        where: { id: product.id },
        data: {
          stockDakar: nextDakar,
          stockNouakchott: nextNkc,
          stockTransit: nextTransit,
          stock: nextAvailableTotal,
        },
      })

      await tx.stockTransfer.create({
        data: {
          productId: product.id,
          fromBranch: input.fromBranch,
          toBranch: input.toBranch,
          quantity: qty,
          status: 'IN_TRANSIT',
          note: input.note?.trim() || null,
          createdBy: userName,
        },
      })

      await tx.movement.create({
        data: {
          type: 'OUT',
          quantity: qty,
          reason: `Expédition transfert ${input.fromBranch} → ${input.toBranch} (En transit)`,
          productId: product.id,
        },
      })
    })

    revalidateInventoryPaths()
    return { success: true }
  } catch (error: any) {
    console.error('Erreur création transfert:', error)
    return { success: false, error: error?.message || 'Impossible de créer le transfert.' }
  }
}

export async function receiveStockTransferAction(transferId: string) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }
  const userName =
    cookieStore.get('session_user_name')?.value ||
    (role === 'admin' ? 'Administrateur' : 'Caissier')

  try {
    await prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({ where: { id: transferId } })
      if (!transfer) throw new Error('Transfert introuvable.')
      if (transfer.status !== 'IN_TRANSIT') {
        throw new Error('Ce transfert a déjà été traité.')
      }

      const product = await tx.product.findUnique({ where: { id: transfer.productId } })
      if (!product) throw new Error('Produit associé introuvable.')

      const { dakar, nouakchott } = splitBranchStock(
        product.stock,
        product.stockDakar,
        product.stockNouakchott
      )

      const nextDakar = transfer.toBranch === 'Dakar' ? dakar + transfer.quantity : dakar
      const nextNkc =
        transfer.toBranch === 'Nouakchott' ? nouakchott + transfer.quantity : nouakchott
      const nextTransit = Math.max(0, product.stockTransit - transfer.quantity)

      await tx.product.update({
        where: { id: product.id },
        data: {
          stockDakar: nextDakar,
          stockNouakchott: nextNkc,
          stockTransit: nextTransit,
          stock: nextDakar + nextNkc,
        },
      })

      await tx.stockTransfer.update({
        where: { id: transfer.id },
        data: {
          status: 'RECEIVED',
          receivedBy: userName,
          receivedAt: new Date(),
        },
      })

      await tx.movement.create({
        data: {
          type: 'IN',
          quantity: transfer.quantity,
          reason: `Réception transfert ${transfer.fromBranch} → ${transfer.toBranch}`,
          productId: product.id,
        },
      })
    })

    revalidateInventoryPaths()
    return { success: true }
  } catch (error: any) {
    console.error('Erreur réception transfert:', error)
    return { success: false, error: error?.message || 'Impossible de réceptionner le transfert.' }
  }
}

export async function cancelStockTransferAction(transferId: string) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findUnique({ where: { id: transferId } })
      if (!transfer) throw new Error('Transfert introuvable.')
      if (transfer.status !== 'IN_TRANSIT') {
        throw new Error('Seul un transfert en cours peut être annulé.')
      }

      const product = await tx.product.findUnique({ where: { id: transfer.productId } })
      if (!product) throw new Error('Produit associé introuvable.')

      const { dakar, nouakchott } = splitBranchStock(
        product.stock,
        product.stockDakar,
        product.stockNouakchott
      )

      const nextDakar = transfer.fromBranch === 'Dakar' ? dakar + transfer.quantity : dakar
      const nextNkc =
        transfer.fromBranch === 'Nouakchott' ? nouakchott + transfer.quantity : nouakchott
      const nextTransit = Math.max(0, product.stockTransit - transfer.quantity)

      await tx.product.update({
        where: { id: product.id },
        data: {
          stockDakar: nextDakar,
          stockNouakchott: nextNkc,
          stockTransit: nextTransit,
          stock: nextDakar + nextNkc,
        },
      })

      await tx.stockTransfer.update({
        where: { id: transfer.id },
        data: { status: 'CANCELLED' },
      })

      await tx.movement.create({
        data: {
          type: 'IN',
          quantity: transfer.quantity,
          reason: `Annulation transfert ${transfer.fromBranch} → ${transfer.toBranch}`,
          productId: product.id,
        },
      })
    })

    revalidateInventoryPaths()
    return { success: true }
  } catch (error: any) {
    console.error('Erreur annulation transfert:', error)
    return { success: false, error: error?.message || "Impossible d'annuler ce transfert." }
  }
}
