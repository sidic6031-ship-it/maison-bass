import Link from 'next/link'
import { notFound } from 'next/navigation'
import prisma from '@/lib/prisma'
import { safeDbQuery } from '@/lib/db-safe'
import { isMoosylApiConfigured, isWaveApiConfigured } from '@/lib/payments'
import { parseMeasurements } from '@/lib/catalog'
import {
  PaymentPortalClient,
  type PortalOrderData,
} from '@/components/payments/payment-portal-client'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Paiement Sécurisé — Wave & Bankily',
  description:
    'Réglez votre commande Maison B.A.S.S. en toute sécurité par Wave (Sénégal) ou Bankily (Mauritanie).',
}

export default async function PaiementPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>
  searchParams: Promise<{ status?: string; provider?: string }>
}) {
  const { orderNumber } = await params
  const { status, provider } = await searchParams

  const [{ data: order }, { data: shop }] = await Promise.all([
    safeDbQuery(
      () =>
        prisma.order.findUnique({
          where: { orderNumber },
        }),
      null
    ),
    safeDbQuery(() => prisma.shop.findFirst(), null),
  ])

  if (!order) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center">
        <h1 className="text-2xl font-semibold text-foreground">Commande introuvable</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          La référence <span className="font-mono font-semibold">#{orderNumber}</span> ne
          correspond à aucune commande active.
        </p>
        <Link
          href="/boutique"
          className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          Retour à la boutique
        </Link>
      </div>
    )
  }

  const parsedItems = Array.isArray(order.items)
    ? (order.items as Array<Record<string, unknown>>).map((it) => ({
        name: String(it.name || 'Article'),
        variant: it.variant ? String(it.variant) : null,
        price: Number(it.price || 0),
        qty: Number(it.quantity ?? it.qty ?? 1),
        isCustomTailoring: Boolean(it.isCustomTailoring),
        tailoringSurcharge: Number(it.tailoringSurcharge || 0),
      }))
    : []

  const orderData: PortalOrderData = {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    deliveryCity: order.deliveryCity,
    currency: order.currency === 'FCFA' ? 'FCFA' : 'MRU',
    total: order.total,
    amountPaid: order.amountPaid,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paymentProvider: order.paymentProvider,
    paymentReference: order.paymentReference,
    status: order.status,
    tailoringDetails: parseMeasurements(order.tailoringDetails),
    items: parsedItems,
    createdAt: order.createdAt.toISOString(),
  }

  return (
    <PaymentPortalClient
      initialOrder={orderData}
      shopInfo={{
        name: shop?.name || 'Maison B.A.S.S.',
        whatsapp: (shop?.whatsapp || '221787173264').replace(/\D/g, ''),
        waveNumber: shop?.waveNumber || '787173264',
        wavePaymentLink: shop?.wavePaymentLink || '',
        bankilyPhone: shop?.bankilyPhone || '41023581',
        bankilyMerchantCode: shop?.bankilyMerchantCode || '',
      }}
      apiStatus={{
        waveApiReady: isWaveApiConfigured(),
        moosylApiReady: isMoosylApiConfigured(),
      }}
      redirectStatus={status}
      redirectProvider={provider}
    />
  )
}
