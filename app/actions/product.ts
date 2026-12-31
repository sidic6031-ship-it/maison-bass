'use server'

import { cookies } from 'next/headers'
import { z } from 'zod'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import {
  applyVariantDelta,
  inferCategory,
  parseBundleProductIds,
  parseVariants,
  PRODUCT_CATEGORIES,
  resolveStockWithVariants,
  splitBranchStock,
  toVariantsJson,
} from '@/lib/catalog'

async function getStaffRole() {
  const role = (await cookies()).get('session_role')?.value
  if (role === 'admin' || role === 'caissier') return role
  return null
}

const productSchema = z.object({
  name: z.string().min(2, { message: 'Le nom du produit doit contenir au moins 2 caractères.' }),
  description: z.string().optional(),
  category: z.string().optional(),
  price: z.coerce.number().positive({ message: 'Le prix doit être supérieur à 0.' }),
  purchasePrice: z.union([z.coerce.number().nonnegative(), z.literal(''), z.null(), z.undefined()]),
  stock: z.coerce.number().int().nonnegative({ message: 'Le stock ne peut pas être négatif.' }),
  image_url: z.string().optional(),
})

function revalidateCatalogPaths() {
  revalidatePath('/stocks')
  revalidatePath('/caisse')
  revalidatePath('/boutique')
  revalidatePath('/accueil')
  revalidatePath('/')
}

function normalizeCategory(rawCat: string | undefined, name: string, description?: string): string {
  const trimmed = (rawCat ?? '').trim()
  if ((PRODUCT_CATEGORIES as readonly string[]).includes(trimmed) && trimmed !== 'Mode') {
    return trimmed
  }
  return inferCategory(name, description ?? null, trimmed || undefined)
}

export async function addProductAction(
  name: string,
  price: string | number,
  stock: string | number,
  description?: string,
  image_url?: string,
  options?: {
    category?: string
    purchasePrice?: string | number | null
    variantsJson?: string | null
    stockDakar?: number
    stockNouakchott?: number
    isPreorder?: boolean
    preorderEndDate?: string | null
    allowCustomTailoring?: boolean
    tailoringSurcharge?: string | number | null
    bundleProductIds?: string[]
    bundleDiscountPercent?: number
  }
) {
  const role = await getStaffRole()
  if (!role) {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const validation = productSchema.safeParse({
    name,
    price,
    stock,
    description,
    image_url,
    category: options?.category,
    purchasePrice: options?.purchasePrice,
  })

  if (!validation.success) {
    return { success: false, error: validation.error.issues[0].message }
  }

  const cleanData = validation.data
  const parsedVariants = parseVariants(options?.variantsJson)
  const rawTotalStock = resolveStockWithVariants(cleanData.stock, parsedVariants)
  const hasExplicitBranches =
    options?.stockDakar !== undefined || options?.stockNouakchott !== undefined
  const branchAlloc = hasExplicitBranches
    ? {
        dakar: Math.max(0, Math.floor(Number(options?.stockDakar ?? 0))),
        nouakchott: Math.max(0, Math.floor(Number(options?.stockNouakchott ?? 0))),
      }
    : splitBranchStock(rawTotalStock, 0, 0)
  const finalStock =
    hasExplicitBranches && parsedVariants.length === 0
      ? branchAlloc.dakar + branchAlloc.nouakchott
      : rawTotalStock
  const finalCategory = normalizeCategory(
    cleanData.category,
    cleanData.name,
    cleanData.description
  )

  const rawCost = cleanData.purchasePrice
  const finalPurchasePrice =
    role === 'admin' && rawCost !== '' && rawCost !== null && rawCost !== undefined
      ? Number(rawCost)
      : null

  const preorderDateObj =
    options?.isPreorder && options?.preorderEndDate
      ? new Date(options.preorderEndDate)
      : null

  const bundleIds = Array.isArray(options?.bundleProductIds)
    ? options.bundleProductIds.filter(Boolean)
    : []

  try {
    await prisma.$transaction(async (tx) => {
      let shop = await tx.shop.findFirst()
      if (!shop) {
        shop = await tx.shop.create({
          data: {
            name: 'Maison B.A.S.S.',
            whatsapp: '221787173264',
            message: 'Bonjour, je souhaite commander depuis Maison B.A.S.S :',
            currency: 'XOF',
          },
        })
      }

      const created = await tx.product.create({
        data: {
          name: cleanData.name.trim(),
          description: cleanData.description?.trim() || '',
          category: finalCategory,
          price: cleanData.price,
          purchasePrice: finalPurchasePrice,
          stock: finalStock,
          stockDakar: branchAlloc.dakar,
          stockNouakchott: branchAlloc.nouakchott,
          stockTransit: 0,
          variants: parsedVariants.length > 0 ? toVariantsJson(parsedVariants) : undefined,
          isPreorder: Boolean(options?.isPreorder),
          preorderEndDate:
            preorderDateObj && !Number.isNaN(preorderDateObj.getTime())
              ? preorderDateObj
              : null,
          allowCustomTailoring: Boolean(options?.allowCustomTailoring),
          tailoringSurcharge: Math.max(0, Number(options?.tailoringSurcharge || 0)),
          bundleProductIds:
            bundleIds.length > 0 ? (bundleIds as Prisma.InputJsonValue) : undefined,
          bundleDiscountPercent: Math.min(
            50,
            Math.max(0, Math.round(Number(options?.bundleDiscountPercent ?? 10)))
          ),
          image_url: cleanData.image_url?.trim() || null,
          shopId: shop.id,
        },
      })

      if (finalStock > 0) {
        await tx.movement.create({
          data: {
            type: 'IN',
            quantity: finalStock,
            reason: 'Stock initial',
            productId: created.id,
          },
        })
      }
    })

    revalidateCatalogPaths()
    return { success: true }
  } catch (error) {
    console.error('Erreur lors de la création du produit:', error)
    return { success: false, error: 'Erreur serveur lors de la création du produit.' }
  }
}

export async function adjustProductStockAction(
  id: string,
  nextStock: number,
  variantLabel?: string,
  branch?: 'Dakar' | 'Nouakchott'
) {
  const role = await getStaffRole()
  if (!role) {
    return { success: false, error: 'Accès non autorisé.' }
  }

  const safeStock = Math.max(0, Math.floor(Number(nextStock)))
  if (Number.isNaN(safeStock)) {
    return { success: false, error: 'Quantité de stock invalide.' }
  }

  try {
    const resultStock = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } })
      if (!existing) throw new Error('Produit introuvable.')

      const currentVariants = parseVariants(existing.variants)
      const currentBranches = splitBranchStock(
        existing.stock,
        existing.stockDakar,
        existing.stockNouakchott
      )

      let finalStock = safeStock
      let updatedVariants = currentVariants
      let delta = safeStock - existing.stock
      let nextDakar = currentBranches.dakar
      let nextNkc = currentBranches.nouakchott

      if (variantLabel && currentVariants.length > 0) {
        const target = currentVariants.find(
          (v) => v.label.toLowerCase() === variantLabel.toLowerCase()
        )
        if (!target) throw new Error(`Variante ${variantLabel} introuvable.`)
        delta = safeStock - target.stock
        updatedVariants = applyVariantDelta(currentVariants, variantLabel, delta, existing.name)
        finalStock = resolveStockWithVariants(existing.stock, updatedVariants)

        const targetBranch = branch || 'Dakar'
        if (targetBranch === 'Nouakchott') {
          nextNkc = Math.max(0, nextNkc + delta)
        } else {
          nextDakar = Math.max(0, nextDakar + delta)
        }
      } else if (branch === 'Nouakchott') {
        delta = safeStock - currentBranches.nouakchott
        nextNkc = safeStock
        finalStock = nextDakar + nextNkc
      } else {
        // Ajustement Dakar ou global : on met à jour Dakar et recalcule le total
        if (branch === 'Dakar') {
          delta = safeStock - currentBranches.dakar
          nextDakar = safeStock
          finalStock = nextDakar + nextNkc
        } else {
          delta = safeStock - existing.stock
          nextDakar = Math.max(0, currentBranches.dakar + delta)
          if (nextDakar + nextNkc !== safeStock) {
            nextDakar = Math.max(0, safeStock - nextNkc)
          }
          finalStock = nextDakar + nextNkc
        }
      }

      await tx.product.update({
        where: { id },
        data: {
          stock: finalStock,
          stockDakar: nextDakar,
          stockNouakchott: nextNkc,
          ...(variantLabel && currentVariants.length > 0
            ? { variants: toVariantsJson(updatedVariants) }
            : {}),
        },
      })

      if (delta !== 0) {
        await tx.movement.create({
          data: {
            type: delta > 0 ? 'IN' : 'OUT',
            quantity: Math.abs(delta),
            reason: variantLabel
              ? `Ajustement inventaire (${variantLabel}${branch ? ` • ${branch}` : ''})`
              : `Ajustement rapide inventaire${branch ? ` (${branch})` : ''}`,
            productId: id,
          },
        })
      }

      return finalStock
    })

    revalidateCatalogPaths()
    return { success: true, stock: resultStock }
  } catch (error: any) {
    console.error("Erreur lors de l'ajustement du stock:", error)
    return { success: false, error: error?.message || 'Impossible de mettre à jour le stock.' }
  }
}

export async function deleteProductAction(id: string) {
  const role = await getStaffRole()
  if (!role) {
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
  const role = await getStaffRole()
  if (!role) {
    return { success: false, error: 'Accès non autorisé.' }
  }

  try {
    const name = String(formData.get('name') || '').trim()
    const description = String(formData.get('description') || '').trim()
    const rawCategory = String(formData.get('category') || '').trim()
    const price = parseFloat(String(formData.get('price') || '0'))
    const rawStock = Math.max(0, parseInt(String(formData.get('stock') || '0'), 10))
    const image_url = String(formData.get('image_url') || '').trim()
    const rawVariantsJson = formData.get('variants_json')
    const rawPurchasePrice = formData.get('purchasePrice')

    const isPreorder = formData.get('isPreorder') === 'true'
    const rawPreorderEnd = String(formData.get('preorderEndDate') || '').trim()
    const preorderDateObj = isPreorder && rawPreorderEnd ? new Date(rawPreorderEnd) : null
    const allowCustomTailoring = formData.get('allowCustomTailoring') === 'true'
    const tailoringSurcharge = Math.max(
      0,
      parseFloat(String(formData.get('tailoringSurcharge') || '0')) || 0
    )
    const rawBundlesJson = formData.get('bundle_ids_json')
    const bundleIds = parseBundleProductIds(rawBundlesJson ? String(rawBundlesJson) : null).filter(
      (bid) => bid !== id
    )
    const bundleDiscountPercent = Math.min(
      50,
      Math.max(0, parseInt(String(formData.get('bundleDiscountPercent') || '10'), 10) || 10)
    )

    if (name.length < 2) {
      return { success: false, error: 'Le nom doit contenir au moins 2 caractères.' }
    }
    if (Number.isNaN(price) || price <= 0) {
      return { success: false, error: 'Le prix doit être supérieur à 0.' }
    }
    if (Number.isNaN(rawStock) || rawStock < 0) {
      return { success: false, error: 'Le stock ne peut pas être négatif.' }
    }

    const parsedVariants = parseVariants(rawVariantsJson ? String(rawVariantsJson) : null)
    const rawDakar = formData.get('stockDakar')
    const rawNkc = formData.get('stockNouakchott')
    const hasBranchInputs = rawDakar !== null || rawNkc !== null
    const parsedDakar = Math.max(0, parseInt(String(rawDakar || '0'), 10) || 0)
    const parsedNkc = Math.max(0, parseInt(String(rawNkc || '0'), 10) || 0)

    const finalStock =
      parsedVariants.length > 0
        ? resolveStockWithVariants(rawStock, parsedVariants)
        : hasBranchInputs
          ? parsedDakar + parsedNkc
          : rawStock
    const finalCategory = normalizeCategory(rawCategory || undefined, name, description)

    await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } })
      if (!existing) throw new Error('Produit introuvable.')

      const existingBranches = splitBranchStock(
        existing.stock,
        existing.stockDakar,
        existing.stockNouakchott
      )
      const finalBranches = hasBranchInputs
        ? {
            dakar: parsedDakar,
            nouakchott: parsedNkc,
          }
        : splitBranchStock(finalStock, existingBranches.dakar, existingBranches.nouakchott)

      let purchasePriceUpdate: number | null | undefined = undefined
      if (role === 'admin' && rawPurchasePrice !== null) {
        const trimmed = String(rawPurchasePrice).trim()
        if (trimmed === '') {
          purchasePriceUpdate = null
        } else {
          const parsedCost = parseFloat(trimmed)
          if (Number.isNaN(parsedCost) || parsedCost < 0) {
            throw new Error("Le prix d'achat doit être positif ou nul.")
          }
          purchasePriceUpdate = parsedCost
        }
      }

      await tx.product.update({
        where: { id },
        data: {
          name,
          description,
          category: finalCategory,
          price,
          ...(purchasePriceUpdate !== undefined ? { purchasePrice: purchasePriceUpdate } : {}),
          stock: finalStock,
          stockDakar: finalBranches.dakar,
          stockNouakchott: finalBranches.nouakchott,
          variants: parsedVariants.length > 0 ? toVariantsJson(parsedVariants) : [],
          isPreorder,
          preorderEndDate:
            preorderDateObj && !Number.isNaN(preorderDateObj.getTime())
              ? preorderDateObj
              : null,
          allowCustomTailoring,
          tailoringSurcharge,
          bundleProductIds: bundleIds as Prisma.InputJsonValue,
          bundleDiscountPercent,
          image_url: image_url || null,
        },
      })

      const delta = finalStock - existing.stock
      if (delta !== 0) {
        await tx.movement.create({
          data: {
            type: delta > 0 ? 'IN' : 'OUT',
            quantity: Math.abs(delta),
            reason: 'Mise à jour fiche produit',
            productId: id,
          },
        })
      }
    })

    revalidateCatalogPaths()
    return { success: true }
  } catch (error: any) {
    console.error('Erreur lors de la modification:', error)
    return { success: false, error: error?.message || 'Impossible de modifier ce produit.' }
  }
}
