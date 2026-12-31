'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { normalizePhone } from '@/lib/catalog'

async function requireAdminRole() {
  const role = (await cookies()).get('session_role')?.value
  return role === 'admin'
}

export async function createAffiliateCodeAction(input: {
  code: string
  ownerName: string
  ownerPhone?: string
  type: 'INFLUENCER' | 'REFERRAL'
  discountPercent: number
  commissionPercent: number
  referrerRewardMru?: number
}) {
  if (!(await requireAdminRole())) {
    return { success: false, error: 'Réservé aux administrateurs.' }
  }

  const cleanCode = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
  const ownerName = input.ownerName.trim()
  if (cleanCode.length < 3) {
    return { success: false, error: 'Le code promo doit contenir au moins 3 caractères.' }
  }
  if (ownerName.length < 2) {
    return { success: false, error: 'Le nom de l’apporteur ou parrain est requis.' }
  }

  const discountPercent = Math.min(50, Math.max(0, Math.round(Number(input.discountPercent || 0))))
  const commissionPercent = Math.min(
    40,
    Math.max(0, Math.round(Number(input.commissionPercent || 0)))
  )
  const referrerRewardMru = Math.max(0, Math.round(Number(input.referrerRewardMru || 0)))
  const cleanPhone = input.ownerPhone ? normalizePhone(input.ownerPhone) : null

  try {
    const existing = await prisma.affiliateCode.findUnique({ where: { code: cleanCode } })
    if (existing) {
      return { success: false, error: `Le code ${cleanCode} existe déjà.` }
    }

    await prisma.affiliateCode.create({
      data: {
        code: cleanCode,
        ownerName,
        ownerPhone: cleanPhone || null,
        type: input.type,
        discountPercent,
        commissionPercent,
        referrerRewardMru,
        isActive: true,
      },
    })

    revalidatePath('/marketing')
    revalidatePath('/boutique')
    return { success: true }
  } catch (error) {
    console.error('Erreur création code affilié:', error)
    return { success: false, error: 'Impossible de créer ce code affilié.' }
  }
}

export async function toggleAffiliateCodeAction(id: string, isActive: boolean) {
  if (!(await requireAdminRole())) {
    return { success: false, error: 'Réservé aux administrateurs.' }
  }

  try {
    await prisma.affiliateCode.update({
      where: { id },
      data: { isActive },
    })
    revalidatePath('/marketing')
    return { success: true }
  } catch {
    return { success: false, error: 'Impossible de modifier ce statut.' }
  }
}

/**
 * Validation publique d'un code promo / parrainage depuis /boutique.
 */
export async function validatePromoCodeAction(rawCode: string) {
  const cleanCode = rawCode.trim().toUpperCase()
  if (!cleanCode) {
    return { valid: false, error: 'Veuillez saisir un code.' }
  }

  try {
    const record = await prisma.affiliateCode.findUnique({
      where: { code: cleanCode },
    })
    if (!record || !record.isActive) {
      return { valid: false, error: 'Code invalide ou expiré.' }
    }

    return {
      valid: true,
      code: record.code,
      discountPercent: record.discountPercent,
      ownerName: record.ownerName,
      type: record.type,
    }
  } catch {
    return { valid: false, error: 'Vérification impossible pour le moment.' }
  }
}

export async function markAbandonedCartRemindedAction(id: string) {
  const role = (await cookies()).get('session_role')?.value
  if (role !== 'admin' && role !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }

  try {
    await prisma.abandonedCart.update({
      where: { id },
      data: { remindedAt: new Date() },
    })
    revalidatePath('/marketing')
    return { success: true }
  } catch {
    return { success: false, error: 'Mise à jour impossible.' }
  }
}
