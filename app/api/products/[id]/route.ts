import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'

async function hasStaffSession() {
  const role = (await cookies()).get('session_role')?.value
  return role === 'admin' || role === 'caissier'
}

// MODIFIER UN PRODUIT (PUT)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await hasStaffSession())) {
    return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 })
  }

  try {
    const resolvedParams = await params
    const productId = resolvedParams.id

    const body = await request.json()
    const { name, description, price, stock, image_url } = body

    const updatedProduct = await prisma.product.update({
      where: {
        id: productId,
      },
      data: {
        name,
        description,
        price: price !== undefined ? parseFloat(price) : undefined,
        stock: stock !== undefined ? Math.max(0, parseInt(stock, 10)) : undefined,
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
  if (!(await hasStaffSession())) {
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
