import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

async function hasStaffSession() {
  const role = (await cookies()).get('session_role')?.value
  return role === 'admin' || role === 'caissier'
}

// GET : Récupérer tous les produits (optionnellement filtrés par shopId)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const shopId = searchParams.get('shopId')

    const whereClause = shopId ? { shopId } : {}

    const products = await prisma.product.findMany({
      where: whereClause,
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json(products, { status: 200 })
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
  if (!(await hasStaffSession())) {
    return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { name, description, price, stock, image_url, shopId } = body

    if (!name || price === undefined) {
      return NextResponse.json(
        { error: 'Le nom et le prix sont obligatoires' },
        { status: 400 }
      )
    }

    const newProduct = await prisma.$transaction(async (tx) => {
      // Résout dynamiquement la boutique existante (évite toute erreur sur une nouvelle BDD)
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
          price: Number(price),
          stock: Math.max(0, Number(stock) || 0),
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
