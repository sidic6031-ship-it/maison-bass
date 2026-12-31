import { cookies } from 'next/headers'
import { AppShell } from '@/components/app-shell'
import { DbOfflineBanner } from '@/components/db-offline-banner'
import { SettingsClient } from '@/components/parametres/settings-client'
import { safeDbQuery } from '@/lib/db-safe'
import { isMoosylApiConfigured, isWaveApiConfigured } from '@/lib/payments'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export default async function ParametresPage() {
  const currentRole = (await cookies()).get('session_role')?.value || 'admin'

  const [{ data: shop, dbOffline: shopOffline }, { data: staff, dbOffline: staffOffline }] =
    await Promise.all([
      safeDbQuery(() => prisma.shop.findFirst(), null),
      safeDbQuery(
        () =>
          prisma.user.findMany({
            select: { id: true, email: true, name: true, role: true },
            orderBy: { role: 'asc' },
          }),
        []
      ),
    ])

  const initialShop = {
    name: shop?.name || 'Maison B.A.S.S.',
    whatsapp: shop?.whatsapp || '221787173264',
    message: shop?.message || 'Bonjour, je souhaite commander depuis Maison B.A.S.S :',
    currency: (shop?.currency === 'MRU' ? 'MRU' : 'XOF') as 'XOF' | 'MRU',
    waveNumber: shop?.waveNumber || '787173264',
    wavePaymentLink: shop?.wavePaymentLink || '',
    bankilyPhone: shop?.bankilyPhone || '41023581',
    bankilyMerchantCode: shop?.bankilyMerchantCode || '',
    orangeMoneyNumber: shop?.orangeMoneyNumber || '',
  }

  return (
    <AppShell
      title="Paramètres"
      subtitle="Configuration de la boutique, Wave, Bankily, WhatsApp et sécurité des accès"
    >
      {shopOffline || staffOffline ? <DbOfflineBanner /> : null}
      <SettingsClient
        initialShop={initialShop}
        staffAccounts={staff}
        currentRole={currentRole}
        gatewayStatus={{
          waveApiReady: isWaveApiConfigured(),
          waveWebhookReady: Boolean(process.env.WAVE_WEBHOOK_SECRET?.trim()),
          moosylApiReady: isMoosylApiConfigured(),
          moosylWebhookReady: Boolean(process.env.MOOSYL_WEBHOOK_SECRET?.trim()),
        }}
      />
    </AppShell>
  )
}
