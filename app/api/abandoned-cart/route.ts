import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { normalizePhone } from '@/lib/catalog'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const sessionKey = String(body.sessionKey || '').trim()
    const rawPhone = String(body.customerPhone || '').trim()
    const cleanPhone = normalizePhone(rawPhone)
    const customerName = String(body.customerName || '').trim() || null
    const deliveryCity = String(body.deliveryCity || '').trim() || 'Dakar'
    const items = Array.isArray(body.items) ? body.items : []
    const total = Math.max(0, Number(body.total || 0))

    if (!sessionKey || cleanPhone.length < 6 || items.length === 0) {
      return NextResponse.json({ skipped: true }, { status: 200 })
    }

    await prisma.abandonedCart.upsert({
      where: { sessionKey },
      update: {
        customerName,
        customerPhone: cleanPhone,
        deliveryCity,
        items,
        total,
        recovered: false,
      },
      create: {
        sessionKey,
        customerName,
        customerPhone: cleanPhone,
        deliveryCity,
        items,
        total,
        recovered: false,
      },
    })

    return NextResponse.json({ saved: true }, { status: 200 })
  } catch (error) {
    console.error('Erreur sauvegarde panier abandonné:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
