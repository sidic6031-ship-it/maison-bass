// Fichier : app/actions/orders.ts
'use server'

import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'

export async function processOrder(items: { id: string | number; qty: number }[]) {
  // 1. VÉRIFICATION DE LA SÉCURITÉ
  const userRole = (await cookies()).get('session_role')?.value
  
  if (userRole !== 'admin' && userRole !== 'caissier') {
    return { success: false, error: 'Accès non autorisé.' }
  }

  // 2. LOGIQUE DE BASE DE DONNÉES (Sécurisée)
  try {
    // On utilise une transaction Prisma pour s'assurer que soit tout passe, soit rien ne passe
    await prisma.$transaction(async (tx) => {
      for (const item of items) {
        // Optionnel mais recommandé : vérifier si le stock est suffisant avant de déduire
        const product = await tx.product.findUnique({ where: { id: String(item.id) } })
        
        if (!product || product.stock < item.qty) {
          throw new Error(`Stock insuffisant pour le produit ID: ${item.id}`)
        }

        // Mise à jour du stock
        await tx.product.update({
          where: { id: String(item.id) },
          data: { stock: { decrement: item.qty } }
        })
      }
      
      // Ici tu pourrais aussi créer une entrée "Order" ou "History" pour garder une trace de la vente
    })

    return { success: true, message: 'Vente validée et stock mis à jour.' }

  } catch (error: any) {
    console.error("Erreur lors de la commande:", error)
    return { success: false, error: error.message || 'Erreur lors du traitement de la commande.' }
  }
}