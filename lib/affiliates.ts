import type { Prisma } from '@prisma/client'

/**
 * Attribue la vente à un code affilié / parrainage de façon idempotente
 * et crédite l'avoir du parrain si applicable.
 */
export async function applyAffiliateRewardsTx(
  tx: Prisma.TransactionClient,
  order: {
    id: string
    total: number
    affiliateCode: string | null
    rewardCredited: boolean
    customerId: string | null
  }
) {
  if (!order.affiliateCode || order.rewardCredited) return

  const affiliate = await tx.affiliateCode.findUnique({
    where: { code: order.affiliateCode },
  })
  if (!affiliate) return

  const commission = Math.round(order.total * (affiliate.commissionPercent / 100))
  await tx.affiliateCode.update({
    where: { id: affiliate.id },
    data: {
      usesCount: { increment: 1 },
      totalSalesMru: { increment: order.total },
      commissionEarnedMru: { increment: commission },
    },
  })

  if (affiliate.type === 'REFERRAL' && affiliate.referrerRewardMru > 0 && affiliate.ownerPhone) {
    const referrer = await tx.customer.findUnique({
      where: { phone: affiliate.ownerPhone },
    })
    if (referrer && referrer.id !== order.customerId) {
      await tx.customer.update({
        where: { id: referrer.id },
        data: {
          creditBalance: { increment: affiliate.referrerRewardMru },
        },
      })
    }
  }

  await tx.order.update({
    where: { id: order.id },
    data: { rewardCredited: true },
  })
}
