import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { finalizeOrderOnlinePayment, verifyMoosylWebhookSignature } from '@/lib/payments'

export async function POST(request: Request) {
  try {
    const rawBody = await request.text()
    const signature = request.headers.get('x-webhook-signature')

    if (process.env.MOOSYL_WEBHOOK_SECRET?.trim()) {
      const isValid = verifyMoosylWebhookSignature(rawBody, signature)
      if (!isValid) {
        return NextResponse.json({ error: 'Signature Moosyl invalide.' }, { status: 401 })
      }
    }

    const payload = JSON.parse(rawBody)
    const event = String(payload?.event || payload?.type || '')
    const data = payload?.data || payload || {}
    const status = String(data?.status || '').toLowerCase()

    if ((event === 'payment-created' || event === 'payment-updated' || !event) && status === 'completed') {
      let targetRef = String(data?.transactionId || data?.clientReference || '')

      if (!targetRef && data?.id) {
        const orderBySession = await prisma.order.findFirst({
          where: { providerSessionId: String(data.id) },
          select: { orderNumber: true },
        })
        if (orderBySession) targetRef = orderBySession.orderNumber
      }

      if (targetRef) {
        const amountMru = Number(data?.amount || 0)
        await finalizeOrderOnlinePayment({
          orderIdOrNumber: targetRef,
          amountPaidMru: amountMru > 0 ? amountMru : undefined,
          paymentMethodLabel: 'Bankily',
          paymentProvider: 'MOOSYL_API',
          externalRef: String(data?.id || data?.transactionId || ''),
          rawPayload: payload,
        })
      }
    }

    return NextResponse.json({ received: true }, { status: 200 })
  } catch (error) {
    console.error('Erreur webhook Moosyl:', error)
    return NextResponse.json({ error: 'Erreur traitement webhook Moosyl.' }, { status: 500 })
  }
}
