import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import {
  finalizeOrderOnlinePayment,
  getWaveCheckoutSession,
  isWaveApiConfigured,
  xofToMru,
} from '@/lib/payments'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const orderNumber = String(body.orderNumber || '').trim()
    if (!orderNumber) {
      return NextResponse.json({ error: 'Numéro de commande requis.' }, { status: 400 })
    }

    const order = await prisma.order.findUnique({ where: { orderNumber } })
    if (!order) {
      return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 })
    }

    if (order.paymentStatus === 'PAID') {
      return NextResponse.json({ status: 'PAID', paymentMethod: order.paymentMethod })
    }

    // Vérification directe côté serveur Wave si une session existe
    if (order.providerSessionId && order.paymentProvider === 'WAVE_API' && isWaveApiConfigured()) {
      const session = await getWaveCheckoutSession(order.providerSessionId)
      if (
        session &&
        (session.payment_status === 'succeeded' || session.checkout_status === 'complete')
      ) {
        await finalizeOrderOnlinePayment({
          orderIdOrNumber: order.orderNumber,
          amountPaidMru: undefined,
          paymentMethodLabel: 'Wave',
          paymentProvider: 'WAVE_API',
          externalRef: session.transaction_id || session.id,
        })
        return NextResponse.json({ status: 'PAID', paymentMethod: 'Wave' })
      }
    }

    return NextResponse.json({
      status: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      amountXofHint: xofToMru(order.total),
    })
  } catch (error) {
    console.error('Erreur vérification paiement:', error)
    return NextResponse.json({ error: 'Erreur vérification.' }, { status: 500 })
  }
}
