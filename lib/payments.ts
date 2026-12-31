import crypto from 'node:crypto'
import type { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { applyAffiliateRewardsTx } from '@/lib/affiliates'

export const FCFA_PER_MRU_RATE = 15

export function mruToXof(amountMru: number): number {
  return Math.max(100, Math.round(Number(amountMru || 0) * FCFA_PER_MRU_RATE))
}

export function xofToMru(amountXof: number): number {
  return Math.round((Number(amountXof || 0) / FCFA_PER_MRU_RATE) * 100) / 100
}

export function toBankilyMru(amountMru: number): number {
  return Math.max(10, Math.round(Number(amountMru || 0)))
}

export function getAppBaseUrl(request?: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')

  if (request) {
    const proto = request.headers.get('x-forwarded-proto') || 'https'
    const host =
      request.headers.get('x-forwarded-host') || request.headers.get('host') || ''
    if (host) {
      return `${host.startsWith('localhost') ? 'http' : proto}://${host}`
    }
    try {
      return new URL(request.url).origin
    } catch {
      // ignore
    }
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }

  return 'https://maison-bass.vercel.app'
}

export function isWaveApiConfigured(): boolean {
  return Boolean(process.env.WAVE_API_KEY?.trim())
}

export function isMoosylApiConfigured(): boolean {
  return Boolean(process.env.MOOSYL_SECRET_KEY?.trim())
}

export interface WaveSessionResult {
  id: string
  wave_launch_url: string
  payment_status?: string
  checkout_status?: string
  client_reference?: string | null
  transaction_id?: string | null
}

/**
 * Crée une session de paiement officielle sur l'API Wave Business (XOF - Sénégal).
 */
export async function createWaveCheckoutSession(params: {
  amountXof: number
  clientReference: string
  successUrl: string
  errorUrl: string
}): Promise<WaveSessionResult> {
  const apiKey = process.env.WAVE_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('WAVE_API_KEY non configurée.')
  }

  const res = await fetch('https://api.wave.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: String(Math.max(100, Math.round(params.amountXof))),
      currency: 'XOF',
      success_url: params.successUrl,
      error_url: params.errorUrl,
      client_reference: params.clientReference,
    }),
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data?.wave_launch_url) {
    throw new Error(data?.message || data?.error || 'Erreur lors de la création de session Wave.')
  }

  return data as WaveSessionResult
}

/**
 * Vérifie côté serveur le statut d'une session Wave existante.
 */
export async function getWaveCheckoutSession(sessionId: string): Promise<WaveSessionResult | null> {
  const apiKey = process.env.WAVE_API_KEY?.trim()
  if (!apiKey || !sessionId) return null

  const res = await fetch(
    `https://api.wave.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
    }
  )

  if (!res.ok) return null
  return (await res.json()) as WaveSessionResult
}

/**
 * Vérifie l'en-tête HMAC-SHA256 `Wave-Signature: t={ts},v1={sig}`.
 */
export function verifyWaveWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.WAVE_WEBHOOK_SECRET?.trim()
  if (!secret || !signatureHeader) return false

  const parts = signatureHeader.split(',')
  let timestamp = ''
  const signatures: string[] = []

  for (const part of parts) {
    const [k, v] = part.trim().split('=')
    if (k === 't' && v) timestamp = v
    if (k === 'v1' && v) signatures.push(v)
  }

  if (!timestamp || signatures.length === 0) return false

  const tsNum = Number(timestamp)
  if (Number.isNaN(tsNum)) return false
  const nowSec = Math.floor(Date.now() / 1000)
  if (Math.abs(nowSec - tsNum) > 300) return false

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}${rawBody}`, 'utf8')
    .digest('hex')

  const expectedBuf = Buffer.from(expected, 'hex')
  for (const sig of signatures) {
    try {
      const sigBuf = Buffer.from(sig, 'hex')
      if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return true
      }
    } catch {
      // ignore invalid hex
    }
  }
  return false
}

export interface MoosylSessionResult {
  id: string
  checkoutUrl: string
  status?: string
}

/**
 * Crée une demande de paiement Bankily / Mauritanie via l'API REST Moosyl (MRU).
 */
export async function createMoosylPaymentRequest(params: {
  amountMru: number
  transactionId: string
  successUrl: string
  cancelUrl: string
}): Promise<MoosylSessionResult> {
  const secretKey = process.env.MOOSYL_SECRET_KEY?.trim()
  if (!secretKey) {
    throw new Error('MOOSYL_SECRET_KEY non configurée.')
  }

  const res = await fetch('https://api.moosyl.com/payment-request', {
    method: 'POST',
    headers: {
      Authorization: secretKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      transactionId: params.transactionId,
      amount: toBankilyMru(params.amountMru),
      successUrl: params.successUrl,
      cancelUrl: params.cancelUrl,
    }),
  })

  const data = await res.json().catch(() => ({}))
  const checkoutUrl =
    data?.checkoutUrl || data?.checkout_url || data?.paymentUrl || data?.url || ''
  const id = data?.id || data?.paymentId || params.transactionId

  if (!res.ok || !checkoutUrl) {
    throw new Error(data?.message || data?.error || 'Erreur lors de la création de paiement Moosyl/Bankily.')
  }

  return { id: String(id), checkoutUrl: String(checkoutUrl), status: data?.status }
}

/**
 * Vérifie l'en-tête `x-webhook-signature: sha256={hex}` de Moosyl.
 */
export function verifyMoosylWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.MOOSYL_WEBHOOK_SECRET?.trim()
  if (!secret || !signatureHeader) return false

  const parts = signatureHeader.trim().split('=')
  if (parts.length !== 2 || parts[0] !== 'sha256') return false
  const receivedHex = parts[1]

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex')

  try {
    const sigBuf = Buffer.from(receivedHex, 'hex')
    const expBuf = Buffer.from(expectedHex, 'hex')
    if (sigBuf.length !== expBuf.length) return false
    return crypto.timingSafeEqual(sigBuf, expBuf)
  } catch {
    return false
  }
}

interface OrderItemLike {
  id?: string
  name?: string
  category?: string
  variant?: string | null
  price?: number
  purchasePrice?: number | null
  quantity?: number
  qty?: number
}

function parseItemsArray(raw: unknown): OrderItemLike[] {
  if (Array.isArray(raw)) return raw as OrderItemLike[]
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as OrderItemLike[]) : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * Marque une commande comme payée (Wave ou Bankily) de façon idempotente,
 * crée ou met à jour la vente officielle `Sale` et met à jour le CRM client.
 */
export async function finalizeOrderOnlinePayment(params: {
  orderIdOrNumber: string
  amountPaidMru?: number
  paymentMethodLabel: string
  paymentProvider: string
  externalRef?: string | null
  rawPayload?: Prisma.InputJsonValue
}) {
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        OR: [{ id: params.orderIdOrNumber }, { orderNumber: params.orderIdOrNumber }],
      },
    })

    if (!order) {
      throw new Error('Commande introuvable.')
    }

    if (order.paymentStatus === 'PAID' && order.saleId) {
      return { order, alreadyProcessed: true }
    }

    const paidMru =
      params.amountPaidMru != null && params.amountPaidMru > 0
        ? Math.min(order.total, params.amountPaidMru)
        : order.total

    const nextAmountPaid = Math.min(order.total, Math.max(order.amountPaid, paidMru))
    const isFullyPaid = nextAmountPaid >= order.total - 0.01
    const nextPaymentStatus = isFullyPaid ? 'PAID' : 'PARTIAL'

    const items = parseItemsArray(order.items)
    let computedCost = 0
    let hasCost = false

    for (const item of items) {
      const qty = Math.floor(Number(item.quantity ?? item.qty ?? 0))
      let unitCost = item.purchasePrice ?? null
      if (unitCost == null && item.id) {
        const prod = await tx.product.findUnique({
          where: { id: String(item.id) },
          select: { purchasePrice: true },
        })
        unitCost = prod?.purchasePrice ?? null
      }
      if (unitCost != null) {
        computedCost += unitCost * qty
        hasCost = true
      }
    }

    let saleId = order.saleId
    if (!saleId) {
      const sale = await tx.sale.create({
        data: {
          total: order.total,
          costTotal: hasCost ? computedCost : null,
          amountPaid: nextAmountPaid,
          paymentStatus: isFullyPaid ? 'PAID' : 'PARTIAL',
          paymentMethod: params.paymentMethodLabel,
          source: 'ONLINE',
          branch: order.branch || 'Dakar',
          cashierName: `${order.customerName} (${params.paymentMethodLabel})`,
          affiliateCode: order.affiliateCode,
          discountAmount: order.discountAmount,
          customerId: order.customerId,
          items: items as unknown as Prisma.InputJsonValue,
        },
      })
      saleId = sale.id

      if (order.customerId) {
        const remainingDebt = Math.max(0, order.total - nextAmountPaid)
        await tx.customer.update({
          where: { id: order.customerId },
          data: {
            totalSpent: { increment: nextAmountPaid },
            ...(remainingDebt > 0 ? { debtBalance: { increment: remainingDebt } } : {}),
          },
        })
      }
    } else {
      await tx.sale.update({
        where: { id: saleId },
        data: {
          amountPaid: nextAmountPaid,
          paymentStatus: isFullyPaid ? 'PAID' : 'PARTIAL',
          paymentMethod: params.paymentMethodLabel,
        },
      })
    }

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        amountPaid: nextAmountPaid,
        paymentMethod: params.paymentMethodLabel,
        paymentStatus: nextPaymentStatus,
        paymentProvider: params.paymentProvider,
        paymentReference: params.externalRef || order.paymentReference,
        status: order.status === 'PENDING' ? 'CONFIRMED' : order.status,
        saleId,
      },
    })

    if (isFullyPaid) {
      await applyAffiliateRewardsTx(tx, {
        id: updatedOrder.id,
        total: updatedOrder.total,
        affiliateCode: updatedOrder.affiliateCode,
        rewardCredited: updatedOrder.rewardCredited,
        customerId: updatedOrder.customerId,
      })
    }

    // Met à jour la transaction en attente ou en crée une
    const pendingTx = await tx.paymentTransaction.findFirst({
      where: {
        orderId: order.id,
        status: { in: ['PENDING', 'SUBMITTED'] },
      },
      orderBy: { createdAt: 'desc' },
    })

    if (pendingTx) {
      await tx.paymentTransaction.update({
        where: { id: pendingTx.id },
        data: {
          status: 'COMPLETED',
          externalRef: params.externalRef || pendingTx.externalRef,
          rawPayload: params.rawPayload,
          saleId,
        },
      })
    } else {
      await tx.paymentTransaction.create({
        data: {
          amount: nextAmountPaid,
          currency: params.paymentMethodLabel.includes('Wave') ? 'XOF' : 'MRU',
          provider: params.paymentProvider,
          status: 'COMPLETED',
          externalRef: params.externalRef || null,
          rawPayload: params.rawPayload,
          orderId: order.id,
          saleId,
          customerId: order.customerId,
        },
      })
    }

    return { order: updatedOrder, alreadyProcessed: false }
  })

  revalidatePath('/historique')
  revalidatePath('/clients')
  revalidatePath('/marketing')
  revalidatePath('/boutique')
  revalidatePath('/')
  revalidatePath(`/paiement/${result.order.orderNumber}`)

  return result
}
