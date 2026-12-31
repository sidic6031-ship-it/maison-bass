'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { type BranchName } from '@/lib/catalog'

export async function openRegisterSessionAction(input: {
  branch: BranchName
  openingFloat: number
  notes?: string
}) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }
  const openedBy =
    cookieStore.get('session_user_name')?.value ||
    (role === 'admin' ? 'Administrateur' : 'Caissier')

  const openingFloat = Math.max(0, Math.round(Number(input.openingFloat || 0)))
  if (Number.isNaN(openingFloat)) {
    return { success: false, error: 'Fond de caisse invalide.' }
  }

  try {
    const existing = await prisma.cashRegisterSession.findFirst({
      where: { branch: input.branch, status: 'OPEN' },
    })
    if (existing) {
      return {
        success: false,
        error: `Une caisse est déjà ouverte à ${input.branch}. Clôturez-la avant d'en ouvrir une nouvelle.`,
      }
    }

    const session = await prisma.cashRegisterSession.create({
      data: {
        branch: input.branch,
        openedBy,
        openingFloat,
        expectedCash: openingFloat,
        status: 'OPEN',
        notes: input.notes?.trim() || null,
      },
    })

    revalidatePath('/caisse')
    revalidatePath('/historique')
    return { success: true, sessionId: session.id }
  } catch (error) {
    console.error('Erreur ouverture caisse:', error)
    return { success: false, error: "Impossible d'ouvrir la caisse." }
  }
}

export async function closeRegisterSessionAction(input: {
  sessionId: string
  countedCash: number
  notes?: string
}) {
  const cookieStore = await cookies()
  const role = cookieStore.get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }
  const closedBy =
    cookieStore.get('session_user_name')?.value ||
    (role === 'admin' ? 'Administrateur' : 'Caissier')

  const countedCash = Math.max(0, Math.round(Number(input.countedCash || 0)))
  if (Number.isNaN(countedCash)) {
    return { success: false, error: 'Montant compté invalide.' }
  }

  try {
    const closed = await prisma.$transaction(async (tx) => {
      const session = await tx.cashRegisterSession.findUnique({
        where: { id: input.sessionId },
      })
      if (!session) throw new Error('Session de caisse introuvable.')
      if (session.status !== 'OPEN') throw new Error('Cette caisse est déjà clôturée.')

      const sales = await tx.sale.findMany({
        where: {
          source: 'POS',
          branch: session.branch,
          createdAt: { gte: session.openedAt },
        },
        select: {
          id: true,
          total: true,
          amountPaid: true,
          paymentMethod: true,
        },
      })

      let cashSales = 0
      let expectedWave = 0
      let expectedOrangeMoney = 0
      let expectedBankily = 0
      let expectedCard = 0

      for (const s of sales) {
        const collected = s.amountPaid ?? s.total
        const m = (s.paymentMethod || '').toLowerCase()
        if (m.includes('wave')) expectedWave += collected
        else if (m.includes('orange')) expectedOrangeMoney += collected
        else if (m.includes('bankily')) expectedBankily += collected
        else if (m.includes('carte')) expectedCard += collected
        else cashSales += collected
      }

      const expectedCash = session.openingFloat + cashSales
      const cashVariance = countedCash - expectedCash

      return tx.cashRegisterSession.update({
        where: { id: session.id },
        data: {
          closedBy,
          expectedCash,
          expectedWave,
          expectedOrangeMoney,
          expectedBankily,
          expectedCard,
          countedCash,
          cashVariance,
          status: 'CLOSED',
          closedAt: new Date(),
          notes: input.notes?.trim() || session.notes,
        },
      })
    })

    revalidatePath('/caisse')
    revalidatePath('/historique')
    revalidatePath('/')
    return {
      success: true,
      variance: closed.cashVariance ?? 0,
      expectedCash: closed.expectedCash,
    }
  } catch (error: any) {
    console.error('Erreur clôture caisse:', error)
    return { success: false, error: error?.message || 'Impossible de clôturer la caisse.' }
  }
}
