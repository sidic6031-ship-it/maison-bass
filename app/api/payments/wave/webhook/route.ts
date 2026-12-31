import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { finalizeOrderOnlinePayment, verifyWaveWebhookSignature, xofToMru } from '@/lib/payments'

export async function POST(request: Request) {
  try {
    const rawBody = await request.text()
    const signature = request.headers.get('Wave-Signature') || request.headers.get('wave-signature')

    // En production, si WAVE_WEBHOOK_SECRET est défini, la signature HMAC-SHA256 est obligatoire
    if (process.env.WAVE_WEBHOOK_SECRET?.trim()) {
      const isValid = verifyWaveWebhookSignature(rawBody, signature)
      if (!isValid) {
        return NextResponse.json({ error: 'Signature Wave invalide.' }, { status: 401 })
      }
    }

    const payload = JSON.parse(rawBody)
    const eventType = String(payload?.type || '')
    const data = payload?.data || {}

    if (
      eventType === 'checkout.session.completed' &&
      (data.payment_status === 'succeeded' || data.checkout_status === 'complete' || data.status === 'complete')
    ) {
      let targetRef = data.client_reference ? String(data.client_reference) : ''

      if (!targetRef && data.id) {
        const orderBySession = await prisma.order.findFirst({
          where: { providerSessionId: String(data.id) },
          select: { orderNumber: true },
        })
        if (orderBySession) targetRef = orderBySession.orderNumber
      }

      if (targetRef) {
        const amountXof = Number(data.amount || 0)
        const amountMru = amountXof > 0 ? xofToMru(amountXof) : undefined

        await finalizeOrderOnlinePayment({
          orderIdOrNumber: targetRef,
          amountPaidMru: amountMru,
          paymentMethodLabel: 'Wave',
          paymentProvider: 'WAVE_API',
          externalRef: String(data.transaction_id || data.id || ''),
          rawPayload: payload,
        })
      }
    }

    return NextResponse.json({ received: true }, { status: 200 })
  } catch (error) {
    console.error('Erreur webhook Wave:', error)
    return NextResponse.json({ error: 'Erreur traitement webhook Wave.' }, { status: 500 })
  }
}
