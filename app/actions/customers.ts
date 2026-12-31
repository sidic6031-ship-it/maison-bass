'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { normalizePhone, parseMeasurements, type TailoringMeasurements } from '@/lib/catalog'

async function requireStaffRole() {
  const role = (await cookies()).get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') return null
  return role
}

export async function upsertCustomerAction(input: {
  name: string
  phone: string
  city?: string
  notes?: string
  measurements?: TailoringMeasurements | null
}) {
  if (!(await requireStaffRole())) {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const name = input.name.trim()
  const cleanPhone = normalizePhone(input.phone)
  if (name.length < 2) {
    return { success: false, error: 'Le nom du client doit contenir au moins 2 caractères.' }
  }
  if (cleanPhone.length < 6) {
    return { success: false, error: 'Numéro de téléphone WhatsApp invalide.' }
  }

  const cleanMeasurements = parseMeasurements(input.measurements)

  try {
    const customer = await prisma.customer.upsert({
      where: { phone: cleanPhone },
      update: {
        name,
        ...(input.city?.trim() ? { city: input.city.trim() } : {}),
        ...(input.notes !== undefined ? { notes: input.notes.trim() || null } : {}),
        ...(cleanMeasurements
          ? { measurements: cleanMeasurements as unknown as Prisma.InputJsonValue }
          : {}),
      },
      create: {
        phone: cleanPhone,
        name,
        city: input.city?.trim() || null,
        notes: input.notes?.trim() || null,
        measurements: cleanMeasurements
          ? (cleanMeasurements as unknown as Prisma.InputJsonValue)
          : undefined,
      },
    })

    revalidatePath('/clients')
    revalidatePath('/caisse')
    return { success: true, customerId: customer.id }
  } catch (error) {
    console.error('Erreur sauvegarde client:', error)
    return { success: false, error: 'Impossible de sauvegarder ce client.' }
  }
}

/**
 * Encaisse une tranche de paiement sur le Crédit Boutique d'un client (ou une vente partielle).
 */
export async function recordDebtInstallmentAction(input: {
  customerId: string
  saleId?: string
  amountMru: number
  paymentMethod: string
  reference?: string
}) {
  if (!(await requireStaffRole())) {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const amount = Math.round(Number(input.amountMru || 0))
  if (Number.isNaN(amount) || amount <= 0) {
    return { success: false, error: 'Le montant versé doit être positif.' }
  }

  const method = input.paymentMethod.trim() || 'Espèces'

  try {
    await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({
        where: { id: input.customerId },
      })
      if (!customer) throw new Error('Client introuvable.')

      const applied = Math.min(amount, Math.max(customer.debtBalance, amount))

      if (input.saleId) {
        const sale = await tx.sale.findUnique({ where: { id: input.saleId } })
        if (sale) {
          const alreadyPaid = sale.amountPaid ?? sale.total
          const nextPaid = Math.min(sale.total, alreadyPaid + amount)
          const nextStatus = nextPaid >= sale.total - 0.01 ? 'PAID' : 'PARTIAL'
          await tx.sale.update({
            where: { id: sale.id },
            data: {
              amountPaid: nextPaid,
              paymentStatus: nextStatus,
            },
          })
        }
      }

      const nextDebt = Math.max(0, customer.debtBalance - amount)
      await tx.customer.update({
        where: { id: customer.id },
        data: {
          debtBalance: nextDebt,
          totalSpent: { increment: applied },
        },
      })

      await tx.paymentTransaction.create({
        data: {
          amount,
          currency: method === 'Wave' || method === 'Orange Money' ? 'XOF' : 'MRU',
          provider: method.toUpperCase().replace(/\s+/g, '_'),
          status: 'COMPLETED',
          externalRef: input.reference?.trim() || null,
          saleId: input.saleId || null,
          customerId: customer.id,
        },
      })
    })

    revalidatePath('/clients')
    revalidatePath('/historique')
    revalidatePath('/')

    return { success: true }
  } catch (error: any) {
    console.error('Erreur encaissement tranche:', error)
    return { success: false, error: error?.message || "Impossible d'enregistrer le règlement." }
  }
}

/**
 * Ajoute ou déduit un Avoir Boutique (+10-15% fidélité ou retour en avoir).
 */
export async function adjustStoreCreditAction(input: {
  customerId: string
  deltaMru: number
}) {
  if (!(await requireStaffRole())) {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const delta = Math.round(Number(input.deltaMru || 0))
  if (Number.isNaN(delta) || delta === 0) {
    return { success: false, error: 'Montant invalide.' }
  }

  try {
    const customer = await prisma.customer.findUnique({ where: { id: input.customerId } })
    if (!customer) return { success: false, error: 'Client introuvable.' }

    const nextCredit = Math.max(0, customer.creditBalance + delta)
    await prisma.customer.update({
      where: { id: customer.id },
      data: { creditBalance: nextCredit },
    })

    revalidatePath('/clients')
    return { success: true, creditBalance: nextCredit }
  } catch (error) {
    console.error('Erreur avoir boutique:', error)
    return { success: false, error: "Impossible de modifier l'avoir boutique." }
  }
}
