import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import {
  createMoosylPaymentRequest,
  createWaveCheckoutSession,
  getAppBaseUrl,
  isMoosylApiConfigured,
  isWaveApiConfigured,
  mruToXof,
  toBankilyMru,
} from '@/lib/payments'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const orderNumber = String(body.orderNumber || '').trim()
    const channel = body.channel === 'bankily' ? 'bankily' : 'wave'
    const mode = body.mode === 'DEPOSIT' ? 'DEPOSIT' : 'FULL'

    if (!orderNumber) {
      return NextResponse.json({ error: 'Numéro de commande requis.' }, { status: 400 })
    }

    const [order, shop] = await Promise.all([
      prisma.order.findUnique({ where: { orderNumber } }),
      prisma.shop.findFirst(),
    ])

    if (!order) {
      return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 })
    }

    if (order.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Cette commande a été annulée.' }, { status: 400 })
    }

    if (order.paymentStatus === 'PAID') {
      return NextResponse.json({
        mode: 'already_paid',
        orderNumber: order.orderNumber,
      })
    }

    const remainingMru = Math.max(0, order.total - order.amountPaid)
    const targetMru =
      mode === 'DEPOSIT' && order.amountPaid === 0
        ? Math.max(100, Math.round(order.total * 0.3))
        : remainingMru > 0
          ? remainingMru
          : order.total

    const baseUrl = getAppBaseUrl(request)
    const successUrl = `${baseUrl}/paiement/${encodeURIComponent(order.orderNumber)}?status=success&provider=${channel}`
    const errorUrl = `${baseUrl}/paiement/${encodeURIComponent(order.orderNumber)}?status=error&provider=${channel}`

    if (channel === 'wave') {
      const amountXof = mruToXof(targetMru)

      if (isWaveApiConfigured()) {
        const session = await createWaveCheckoutSession({
          amountXof,
          clientReference: order.orderNumber,
          successUrl,
          errorUrl,
        })

        await prisma.$transaction([
          prisma.order.update({
            where: { id: order.id },
            data: {
              paymentMethod: 'Wave',
              paymentProvider: 'WAVE_API',
              providerSessionId: session.id,
            },
          }),
          prisma.paymentTransaction.create({
            data: {
              amount: amountXof,
              currency: 'XOF',
              provider: 'WAVE_API',
              status: 'PENDING',
              externalRef: session.id,
              checkoutUrl: session.wave_launch_url,
              orderId: order.id,
              customerId: order.customerId,
            },
          }),
        ])

        return NextResponse.json({
          mode: 'redirect',
          provider: 'WAVE_API',
          checkoutUrl: session.wave_launch_url,
          sessionId: session.id,
          amount: amountXof,
          amountMru: targetMru,
          currency: 'XOF',
        })
      }

      // Mode guidé Wave (lien marchand pay.wave.com/m/... ou numéro Wave configuré)
      const waveLink = shop?.wavePaymentLink?.trim() || ''
      const wavePhone = (shop?.waveNumber || shop?.whatsapp || '221787173264').replace(/\D/g, '')
      const qrContent = waveLink || `https://pay.wave.com/m/${wavePhone}?amount=${amountXof}`

      await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: {
            paymentMethod: 'Wave',
            paymentProvider: 'WAVE_MANUAL',
          },
        }),
        prisma.paymentTransaction.create({
          data: {
            amount: amountXof,
            currency: 'XOF',
            provider: 'WAVE_MANUAL',
            status: 'PENDING',
            checkoutUrl: waveLink || null,
            orderId: order.id,
            customerId: order.customerId,
          },
        }),
      ])

      return NextResponse.json({
        mode: 'guided',
        provider: 'WAVE_MANUAL',
        paymentLink: waveLink || null,
        accountNumber: wavePhone,
        qrContent,
        amount: amountXof,
        amountMru: targetMru,
        currency: 'XOF',
      })
    }

    // Channel = bankily (Mauritanie - MRU)
    const amountMru = toBankilyMru(targetMru)

    if (isMoosylApiConfigured()) {
      const session = await createMoosylPaymentRequest({
        amountMru,
        transactionId: order.orderNumber,
        successUrl,
        cancelUrl: errorUrl,
      })

      await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: {
            paymentMethod: 'Bankily',
            paymentProvider: 'MOOSYL_API',
            providerSessionId: session.id,
          },
        }),
        prisma.paymentTransaction.create({
          data: {
            amount: amountMru,
            currency: 'MRU',
            provider: 'MOOSYL_API',
            status: 'PENDING',
            externalRef: session.id,
            checkoutUrl: session.checkoutUrl,
            orderId: order.id,
            customerId: order.customerId,
          },
        }),
      ])

      return NextResponse.json({
        mode: 'redirect',
        provider: 'MOOSYL_API',
        checkoutUrl: session.checkoutUrl,
        sessionId: session.id,
        amount: amountMru,
        amountMru,
        currency: 'MRU',
      })
    }

    // Mode guidé Bankily (Code commerçant B-Pay / Numéro Bankily)
    const merchantCode = shop?.bankilyMerchantCode?.trim() || ''
    const bankilyPhone = (shop?.bankilyPhone || '41023581').replace(/\D/g, '')
    const qrContent = merchantCode
      ? `BANKILY:BPAY:${merchantCode}:${amountMru}:MRU:${order.orderNumber}`
      : `BANKILY:${bankilyPhone}:${amountMru}:MRU:${order.orderNumber}`

    await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: {
          paymentMethod: 'Bankily',
          paymentProvider: 'BANKILY_MANUAL',
        },
      }),
      prisma.paymentTransaction.create({
        data: {
          amount: amountMru,
          currency: 'MRU',
          provider: 'BANKILY_MANUAL',
          status: 'PENDING',
          orderId: order.id,
          customerId: order.customerId,
        },
      }),
    ])

    return NextResponse.json({
      mode: 'guided',
      provider: 'BANKILY_MANUAL',
      merchantCode: merchantCode || null,
      accountNumber: bankilyPhone,
      qrContent,
      amount: amountMru,
      amountMru,
      currency: 'MRU',
    })
  } catch (error: any) {
    console.error('Erreur initiation paiement:', error)
    return NextResponse.json(
      { error: error?.message || "Impossible d'initialiser le paiement." },
      { status: 500 }
    )
  }
}
