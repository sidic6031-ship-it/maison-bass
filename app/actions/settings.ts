'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'

const shopSchema = z.object({
  name: z.string().min(2, { message: 'Le nom de la boutique doit contenir au moins 2 caractères.' }),
  whatsapp: z.string().min(6, { message: 'Le numéro WhatsApp semble invalide.' }),
  message: z.string().min(4, { message: 'Le message d’introduction est trop court.' }),
  currency: z.enum(['XOF', 'MRU']),
  waveNumber: z.string().optional(),
  wavePaymentLink: z.string().optional(),
  bankilyPhone: z.string().optional(),
  bankilyMerchantCode: z.string().optional(),
  orangeMoneyNumber: z.string().optional(),
})

const passwordSchema = z.object({
  email: z.string().email({ message: 'Adresse email invalide.' }),
  currentPassword: z.string().min(6, { message: 'Mot de passe actuel requis.' }),
  newPassword: z
    .string()
    .min(6, { message: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' }),
})

/**
 * Enregistre la configuration de la boutique, WhatsApp, Wave et Bankily en base Postgres.
 */
export async function updateShopSettingsAction(input: {
  name: string
  whatsapp: string
  message: string
  currency: string
  waveNumber?: string
  wavePaymentLink?: string
  bankilyPhone?: string
  bankilyMerchantCode?: string
  orangeMoneyNumber?: string
}) {
  const sessionRole = (await cookies()).get('session_role')?.value
  if (sessionRole !== 'admin' && sessionRole !== 'caissier') {
    return { success: false, error: 'Session expirée. Veuillez vous reconnecter.' }
  }

  const parsed = shopSchema.safeParse({
    name: input.name.trim(),
    whatsapp: input.whatsapp.replace(/\s+/g, '').trim(),
    message: input.message.trim(),
    currency: input.currency,
    waveNumber: (input.waveNumber || '').replace(/\s+/g, '').trim(),
    wavePaymentLink: (input.wavePaymentLink || '').trim(),
    bankilyPhone: (input.bankilyPhone || '').replace(/\s+/g, '').trim(),
    bankilyMerchantCode: (input.bankilyMerchantCode || '').trim(),
    orangeMoneyNumber: (input.orangeMoneyNumber || '').replace(/\s+/g, '').trim(),
  })

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const clean = parsed.data

  try {
    const dataPayload = {
      name: clean.name,
      whatsapp: clean.whatsapp,
      message: clean.message,
      currency: clean.currency,
      waveNumber: clean.waveNumber || null,
      wavePaymentLink: clean.wavePaymentLink || null,
      bankilyPhone: clean.bankilyPhone || null,
      bankilyMerchantCode: clean.bankilyMerchantCode || null,
      orangeMoneyNumber: clean.orangeMoneyNumber || null,
    }

    const existing = await prisma.shop.findFirst()
    if (existing) {
      await prisma.shop.update({
        where: { id: existing.id },
        data: dataPayload,
      })
    } else {
      await prisma.shop.create({
        data: dataPayload,
      })
    }

    revalidatePath('/parametres')
    revalidatePath('/boutique')
    revalidatePath('/accueil')
    revalidatePath('/caisse')

    return { success: true }
  } catch (error) {
    console.error('Erreur mise à jour boutique:', error)
    return { success: false, error: 'Impossible de sauvegarder dans la base.' }
  }
}

export async function changePasswordAction(input: {
  email: string
  currentPassword: string
  newPassword: string
}) {
  const sessionRole = (await cookies()).get('session_role')?.value
  if (sessionRole !== 'admin' && sessionRole !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const parsed = passwordSchema.safeParse({
    email: input.email.trim().toLowerCase(),
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
  })

  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const clean = parsed.data

  try {
    const user = await prisma.user.findUnique({ where: { email: clean.email } })
    if (!user) {
      return { success: false, error: 'Compte utilisateur introuvable.' }
    }

    if (sessionRole !== 'admin' && user.role !== sessionRole) {
      return { success: false, error: 'Seul un administrateur peut modifier ce compte.' }
    }

    const valid = await bcrypt.compare(clean.currentPassword, user.password)
    if (!valid) {
      return { success: false, error: 'Le mot de passe actuel est incorrect.' }
    }

    const hashed = await bcrypt.hash(clean.newPassword, 10)
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    })

    return { success: true }
  } catch (error) {
    console.error('Erreur modification mot de passe:', error)
    return { success: false, error: 'Impossible de mettre à jour le mot de passe.' }
  }
}
