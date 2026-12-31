import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const orderNumber = String(body.orderNumber || '').trim()
    const provider = String(body.provider || 'WAVE_MANUAL').trim()
    const reference = String(body.reference || '').trim()
    const payerPhone = String(body.payerPhone || '').trim()
    const amountPaid = Number(body.amountPaid || 0)

    if (!orderNumber) {
      return NextResponse.json({ error: 'Numéro de commande manquant.' }, { status: 400 })
    }
    if (reference.length < 4) {
      return NextResponse.json(
        { error: 'Veuillez saisir la référence ou ID de transaction reçu par SMS (min. 4 caractères).' },
        { status: 400 }
      )
    }

    const order = await prisma.order.findUnique({ where: { orderNumber } })
    if (!order) {
      return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 })
    }

    const methodLabel = provider.includes('BANKILY') ? 'Bankily' : 'Wave'

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentMethod: methodLabel,
          paymentProvider: provider,
          paymentReference: payerPhone ? `${reference} (${payerPhone})` : reference,
          paymentStatus: order.paymentStatus === 'PAID' ? 'PAID' : 'SUBMITTED',
        },
      })

      const latestPending = await tx.paymentTransaction.findFirst({
        where: { orderId: order.id, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
      })

      if (latestPending) {
        await tx.paymentTransaction.update({
          where: { id: latestPending.id },
          data: {
            status: 'SUBMITTED',
            externalRef: reference,
            rawPayload: { reference, payerPhone, submittedAt: new Date().toISOString() },
          },
        })
      } else {
        await tx.paymentTransaction.create({
          data: {
            amount: amountPaid > 0 ? amountPaid : order.total,
            currency: methodLabel === 'Wave' ? 'XOF' : 'MRU',
            provider,
            status: 'SUBMITTED',
            externalRef: reference,
            rawPayload: { reference, payerPhone, submittedAt: new Date().toISOString() },
            orderId: order.id,
            customerId: order.customerId,
          },
        })
      }
    })

    revalidatePath('/historique')
    revalidatePath('/')
    revalidatePath(`/paiement/${order.orderNumber}`)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Erreur soumission preuve de paiement:', error)
    return NextResponse.json(
      { error: error?.message || "Impossible d'enregistrer la référence." },
      { status: 500 }
    )
  }
}
