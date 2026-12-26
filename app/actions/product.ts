'use server'

import { cookies } from 'next/headers'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

async function requireStaffSession() {
  const role = (await cookies()).get('session_role')?.value
  return role === 'admin' || role === 'caissier'
}

const productSchema = z.object({
  name: z.string().min(2, { message: 'Le nom du produit doit contenir au moins 2 caractères.' }),
  description: z.string().optional(),
  price: z.coerce.number().positive({ message: 'Le prix doit être supérieur à 0.' }),
  stock: z.coerce.number().int().nonnegative({ message: 'Le stock ne peut pas être négatif.' }),
  image_url: z.string().optional(),
})

function revalidateCatalogPaths() {
  revalidatePath('/stocks')
  revalidatePath('/caisse')
  revalidatePath('/boutique')
  revalidatePath('/')
}

export async function addProductAction(
  name: string,
  price: string | number,
  stock: string | number,
  description?: string,
  image_url?: string
) {
  if (!(await requireStaffSession())) {
    return { success: false, error: 'Accès non autorisé.' }
  }
  const validation = productSchema.safeParse({ name, price, stock, description, image_url })

  if (!validation.success) {
    return { success: false, error: validation.error.issues[0].message }
  }

  const cleanData = validation.data

  try {
    let shop = await prisma.shop.findFirst()

    if (!shop) {
      shop = await prisma.shop.create({
        data: { name: 'Maison Bass', currency: 'XOF' },
      })
    }

    await prisma.product.create({
      data: {
        name: cleanData.name.trim(),
        description: cleanData.description?.trim() || '',
        price: cleanData.price,
        stock: cleanData.stock,
        image_url: cleanData.image_url?.trim() || null,
        shopId: shop.id,
      },
    })

    revalidateCatalogPaths()
    return { success: true }
  } catch (error) {
    console.error('Erreur lors de la création du produit:', error)
    return { success: false, error: 'Erreur serveur lors de la création du produit.' }
  }
}

export async function adjustProductStockAction(id: string, nextStock: number) {
  if (!(await requireStaffSession())) {
    return { success: false, error: 'Accès non autorisé.' }
  }
  const safeStock = Math.max(0, Math.floor(Number(nextStock)))
  if (Number.isNaN(safeStock)) {
    return { success: false, error: 'Quantité de stock invalide.' }
  }

  try {
    await prisma.product.update({
      where: { id },
      data: { stock: safeStock },
    })

    revalidateCatalogPaths()
    return { success: true, stock: safeStock }
  } catch (error) {
    console.error("Erreur lors de l'ajustement du stock:", error)
    return { success: false, error: 'Impossible de mettre à jour le stock.' }
  }
}

export async function deleteProductAction(id: string) {
  if (!(await requireStaffSession())) {
    return { success: false, error: 'Accès non autorisé.' }
  }
  try {
    await prisma.$transaction([
      prisma.movement.deleteMany({ where: { productId: id } }),
      prisma.product.delete({ where: { id } }),
    ])

    revalidateCatalogPaths()
    return { success: true }
  } catch (error) {
    console.error('Erreur lors de la suppression:', error)
    return { success: false, error: 'Impossible de supprimer ce produit.' }
  }
}

export async function updateProductAction(id: string, formData: FormData) {
  if (!(await requireStaffSession())) {
    return { success: false, error: 'Accès non autorisé.' }
  }
  try {
    const name = String(formData.get('name') || '').trim()
    const description = String(formData.get('description') || '').trim()
    const price = parseFloat(String(formData.get('price') || '0'))
    const stock = Math.max(0, parseInt(String(formData.get('stock') || '0'), 10))
    const image_url = String(formData.get('image_url') || '').trim()

    if (name.length < 2) {
      return { success: false, error: 'Le nom doit contenir au moins 2 caractères.' }
    }
    if (Number.isNaN(price) || price <= 0) {
      return { success: false, error: 'Le prix doit être supérieur à 0.' }
    }
    if (Number.isNaN(stock) || stock < 0) {
      return { success: false, error: 'Le stock ne peut pas être négatif.' }
    }

    await prisma.product.update({
      where: { id },
      data: {
        name,
        description,
        price,
        stock,
        image_url: image_url || null,
      },
    })

    revalidateCatalogPaths()
    return { success: true }
  } catch (error) {
    console.error('Erreur lors de la modification:', error)
    return { success: false, error: 'Impossible de modifier ce produit.' }
  }
}
