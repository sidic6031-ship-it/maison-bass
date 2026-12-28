'use server'

import { cookies, headers } from 'next/headers'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/prisma'

const MAX_ATTEMPTS = 5
const WINDOW_MS = 5 * 60 * 1000
const loginAttempts = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(key: string): string | null {
  const now = Date.now()
  const entry = loginAttempts.get(key)
  if (!entry) return null
  if (now > entry.resetAt) {
    loginAttempts.delete(key)
    return null
  }
  if (entry.count >= MAX_ATTEMPTS) {
    const minutesLeft = Math.max(1, Math.ceil((entry.resetAt - now) / 60000))
    return `Trop de tentatives. Veuillez réessayer dans ${minutesLeft} minute(s).`
  }
  return null
}

function recordFailedAttempt(key: string) {
  const now = Date.now()
  const entry = loginAttempts.get(key)
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
  } else {
    entry.count += 1
  }
}

const loginSchema = z.object({
  email: z.string().email({ message: "L'adresse email n'est pas valide." }),
  password: z.string().min(6, { message: 'Le mot de passe doit contenir au moins 6 caractères.' }),
  role: z.enum(['admin', 'caissier'], { message: 'Veuillez sélectionner un rôle valide.' }),
})

export async function loginAction(email: string, mdp: string, role: string) {
  const normalizedEmail = email.trim().toLowerCase()

  // 1. Validation Zod
  const validation = loginSchema.safeParse({
    email: normalizedEmail,
    password: mdp,
    role,
  })

  if (!validation.success) {
    return {
      success: false,
      error: validation.error.issues[0].message,
    }
  }

  const cleanData = validation.data

  const blockedMessage = checkRateLimit(cleanData.email)
  if (blockedMessage) {
    return { success: false, error: blockedMessage }
  }

  try {
    // 2. Recherche de l'utilisateur dans MySQL
    const user = await prisma.user.findUnique({
      where: { email: cleanData.email },
    })

    // Si l'utilisateur n'existe pas ou si le rôle sélectionné ne correspond pas
    if (!user || user.role !== cleanData.role) {
      recordFailedAttempt(cleanData.email)
      return { success: false, error: 'Email, mot de passe ou rôle incorrect.' }
    }

    // 3. Vérification du mot de passe haché
    const isPasswordValid = await bcrypt.compare(cleanData.password, user.password)

    if (!isPasswordValid) {
      recordFailedAttempt(cleanData.email)
      return { success: false, error: 'Email, mot de passe ou rôle incorrect.' }
    }

    loginAttempts.delete(cleanData.email)

    // 4. Création du cookie de session (secure uniquement si HTTPS)
    const reqHeaders = await headers()
    const isHttps = reqHeaders.get('x-forwarded-proto') === 'https'

    const cookieStore = await cookies()
    cookieStore.set('session_role', user.role, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24, // 1 jour
    })
    cookieStore.set(
      'session_user_name',
      user.name || (user.role === 'admin' ? 'Administrateur' : 'Caissier'),
      {
        httpOnly: true,
        secure: isHttps,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24,
      }
    )

    return { success: true, userName: user.name || null }
  } catch (error) {
    console.error('Erreur de connexion:', error)
    return { success: false, error: 'Erreur serveur lors de la connexion.' }
  }
}

export async function logoutAction() {
  const cookieStore = await cookies()
  cookieStore.delete('session_role')
  cookieStore.delete('session_user_name')
}
