import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import {
  inferCategory,
  parseVariants,
  resolveStockWithVariants,
  toVariantsJson,
} from '@/lib/catalog'

async function getStaffRole() {
  const role = (await cookies()).get('session_role')?.value
  if (role === 'admin' || role === 'caissier') return role
  return null
}

// GET : Récupérer tous les produits (cost masqué sauf admin)
export async function GET(request: Request) {
  try {
    const role = await getStaffRole()
    const { searchParams } = new URL(request.url)
    const shopId = searchParams.get('shopId')

    const whereClause = shopId ? { shopId } : {}

    const products = await prisma.product.findMany({
      where: whereClause,
      orderBy: {
        createdAt: 'desc',
      },
    })

    const sanitized = products.map((p) => ({
      ...p,
      purchasePrice: role === 'admin' ? p.purchasePrice : undefined,
    }))

    return NextResponse.json(sanitized, { status: 200 })
  } catch (error) {
    console.error('Erreur lors de la récupération des produits:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la récupération des produits' },
      { status: 500 }
    )
  }
}

// POST : Créer un nouveau produit (réservé au personnel connecté)
export async function POST(request: Request) {
  const role = await getStaffRole()
  if (!role) {
    return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { name, description, category, price, purchasePrice, stock, variants, image_url, shopId } = body

    if (!name || price === undefined) {
      return NextResponse.json(
        { error: 'Le nom et le prix sont obligatoires' },
        { status: 400 }
      )
    }

    const parsedVariants = parseVariants(variants)
    const finalStock = resolveStockWithVariants(Number(stock) || 0, parsedVariants)
    const finalCategory = inferCategory(
      String(name).trim(),
      description ? String(description).trim() : null,
      category ? String(category).trim() : undefined
    )

    const cleanPurchasePrice =
      role === 'admin' && purchasePrice !== undefined && purchasePrice !== null && purchasePrice !== ''
        ? Math.max(0, Number(purchasePrice))
        : null

    const newProduct = await prisma.$transaction(async (tx) => {
      let shop = shopId
        ? await tx.shop.findUnique({ where: { id: String(shopId) } })
        : null

      if (!shop) {
        shop = await tx.shop.findFirst()
      }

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

      const product = await tx.product.create({
        data: {
          name: String(name).trim(),
          description: description ? String(description).trim() : null,
          category: finalCategory,
          price: Number(price),
          purchasePrice: cleanPurchasePrice,
          stock: finalStock,
          variants: parsedVariants.length > 0 ? toVariantsJson(parsedVariants) : undefined,
          image_url: image_url ? String(image_url).trim() : null,
          shopId: shop.id,
        },
      })

      if (product.stock > 0) {
        await tx.movement.create({
          data: {
            type: 'IN',
            quantity: product.stock,
            reason: 'Stock initial',
            productId: product.id,
          },
        })
      }

      return product
    })

    return NextResponse.json(newProduct, { status: 201 })
  } catch (error) {
    console.error('Erreur lors de la création du produit:', error)
    return NextResponse.json(
      { error: 'Erreur lors de la création du produit' },
      { status: 500 }
    )
  }
}
