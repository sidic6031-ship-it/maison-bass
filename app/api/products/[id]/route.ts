import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { parseVariants, resolveStockWithVariants, toVariantsJson } from '@/lib/catalog'

async function getStaffRole() {
  const role = (await cookies()).get('session_role')?.value
  if (role === 'admin' || role === 'caissier') return role
  return null
}

// MODIFIER UN PRODUIT (PUT)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const role = await getStaffRole()
  if (!role) {
    return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 })
  }

  try {
    const resolvedParams = await params
    const productId = resolvedParams.id

    const body = await request.json()
    const { name, description, category, price, purchasePrice, stock, variants, image_url } = body

    const parsedVariants = variants !== undefined ? parseVariants(variants) : undefined
    const computedStock =
      parsedVariants && parsedVariants.length > 0
        ? resolveStockWithVariants(Number(stock) || 0, parsedVariants)
        : stock !== undefined
          ? Math.max(0, parseInt(stock, 10))
          : undefined

    const updatedProduct = await prisma.product.update({
      where: {
        id: productId,
      },
      data: {
        name,
        description,
        ...(category !== undefined ? { category: String(category).trim() || 'Mode' } : {}),
        price: price !== undefined ? parseFloat(price) : undefined,
        ...(role === 'admin' && purchasePrice !== undefined
          ? {
              purchasePrice:
                purchasePrice === null || purchasePrice === '' ? null : Math.max(0, parseFloat(purchasePrice)),
            }
          : {}),
        stock: computedStock,
        ...(parsedVariants !== undefined ? { variants: toVariantsJson(parsedVariants) } : {}),
        image_url,
      },
    })

    return NextResponse.json(updatedProduct, { status: 200 })
  } catch (error) {
    console.error('Erreur lors de la mise à jour :', error)
    return NextResponse.json(
      { error: 'Impossible de modifier le produit.' },
      { status: 500 }
    )
  }
}

// SUPPRIMER UN PRODUIT (DELETE)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const role = await getStaffRole()
  if (!role) {
    return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 })
  }

  try {
    const resolvedParams = await params
    const productId = resolvedParams.id

    await prisma.$transaction([
      prisma.movement.deleteMany({
        where: { productId },
      }),
      prisma.product.delete({
        where: { id: productId },
      }),
    ])

    return NextResponse.json({ message: 'Produit supprimé avec succès.' }, { status: 200 })
  } catch (error) {
    console.error('Erreur lors de la suppression :', error)
    return NextResponse.json(
      { error: 'Impossible de supprimer ce produit.' },
      { status: 500 }
    )
  }
}
