'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Check,
  Copy,
  Gift,
  Link2,
  Megaphone,
  MessageCircle,
  Plus,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react'
import {
  createAffiliateCodeAction,
  markAbandonedCartRemindedAction,
  toggleAffiliateCodeAction,
} from '@/app/actions/marketing'
import { useCurrency } from '@/components/currency-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { formatPrice } from '@/lib/data'

export interface AffiliateCodeItem {
  id: string
  code: string
  ownerName: string
  ownerPhone: string | null
  type: 'INFLUENCER' | 'REFERRAL'
  discountPercent: number
  commissionPercent: number
  referrerRewardMru: number
  usesCount: number
  totalSalesMru: number
  commissionEarnedMru: number
  isActive: boolean
  createdAt: string
}

export interface AbandonedCartItem {
  id: string
  customerName: string | null
  customerPhone: string
  deliveryCity: string | null
  items: Array<{ name?: string; qty?: number; variant?: string | null }>
  total: number
  remindedAt: string | null
  updatedAt: string
}

type MarketingTab = 'affiliates' | 'abandoned'

export function MarketingClient({
  initialAffiliates,
  initialAbandonedCarts,
  isAdmin,
  shopName,
}: {
  initialAffiliates: AffiliateCodeItem[]
  initialAbandonedCarts: AbandonedCartItem[]
  isAdmin: boolean
  shopName: string
}) {
  const router = useRouter()
  const { currency } = useCurrency()
  const [isPending, startTransition] = useTransition()

  const [tab, setTab] = useState<MarketingTab>('affiliates')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Création code affilié
  const [code, setCode] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [ownerPhone, setOwnerPhone] = useState('')
  const [type, setType] = useState<'INFLUENCER' | 'REFERRAL'>('INFLUENCER')
  const [discountPercent, setDiscountPercent] = useState('10')
  const [commissionPercent, setCommissionPercent] = useState('5')
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const stats = useMemo(() => {
    const activeCount = initialAffiliates.filter((a) => a.isActive).length
    const affiliateRevenue = initialAffiliates.reduce((s, a) => s + a.totalSalesMru, 0)
    const commissionsDue = initialAffiliates.reduce((s, a) => s + a.commissionEarnedMru, 0)
    const abandonedTotal = initialAbandonedCarts.reduce((s, c) => s + c.total, 0)
    return {
      activeCount,
      affiliateRevenue,
      commissionsDue,
      abandonedCount: initialAbandonedCarts.length,
      abandonedTotal,
    }
  }, [initialAffiliates, initialAbandonedCarts])

  function handleCreateCode(e: React.FormEvent) {
    e.preventDefault()
    setFormMsg(null)
    startTransition(async () => {
      const res = await createAffiliateCodeAction({
        code,
        ownerName,
        ownerPhone,
        type,
        discountPercent: Number(discountPercent),
        commissionPercent: Number(commissionPercent),
        referrerRewardMru: type === 'REFERRAL' ? 500 : 0,
      })
      if (!res.success) {
        setFormMsg({ type: 'err', text: res.error || 'Création impossible.' })
      } else {
        setCode('')
        setOwnerName('')
        setOwnerPhone('')
        setFormMsg({ type: 'ok', text: 'Code affilié créé et prêt à partager !' })
        router.refresh()
      }
    })
  }

  function handleToggle(item: AffiliateCodeItem) {
    startTransition(async () => {
      await toggleAffiliateCodeAction(item.id, !item.isActive)
      router.refresh()
    })
  }

  async function copyAffiliateLink(item: AffiliateCodeItem) {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://maison-bass.vercel.app'
    const url = `${origin}/boutique?ref=${encodeURIComponent(item.code)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(item.id)
      setTimeout(() => setCopiedId((c) => (c === item.id ? null : c)), 1800)
    } catch {
      // Ignore
    }
  }

  function handleRemindCart(cart: AbandonedCartItem) {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://maison-bass.vercel.app'
    const itemsList = cart.items
      .map((i) => `- ${i.qty ?? 1}x ${i.name || 'Article'}${i.variant ? ` (${i.variant})` : ''}`)
      .join('\n')

    const msg = [
      `Bonjour ${cart.customerName || ''}`.trim() + ',',
      '',
      `Vos articles chez *${shopName}* vous attendent encore (${formatPrice(cart.total, currency)}) :`,
      itemsList,
      '',
      `Finalisez rapidement votre commande ici : ${origin}/boutique`,
    ].join('\n')

    const waUrl = `https://wa.me/${cart.customerPhone.replace(/\D/g, '')}?text=${encodeURIComponent(
      msg
    )}`
    window.open(waUrl, '_blank', 'noopener,noreferrer')

    startTransition(async () => {
      await markAbandonedCartRemindedAction(cart.id)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* KPIS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Codes actifs</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.activeCount}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Megaphone className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">CA généré par affiliés</p>
              <p className="mt-1.5 text-2xl font-semibold text-primary tabular-nums">
                {formatPrice(stats.affiliateRevenue, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <TrendingUp className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Commissions dues</p>
              <p className="mt-1.5 text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatPrice(stats.commissionsDue, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Gift className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Paniers à relancer ({stats.abandonedCount})
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatPrice(stats.abandonedTotal, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ShoppingBag className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ONGLETS */}
      <div className="inline-flex w-fit rounded-xl border border-border bg-muted/60 p-1">
        <button
          type="button"
          onClick={() => setTab('affiliates')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
            tab === 'affiliates'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Link2 className="size-4 text-primary" aria-hidden="true" />
          Affiliés &amp; Parrainage ({initialAffiliates.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('abandoned')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
            tab === 'abandoned'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MessageCircle className="size-4 text-[#25D366]" aria-hidden="true" />
          Paniers abandonnés ({initialAbandonedCarts.length})
        </button>
      </div>

      {tab === 'affiliates' ? (
        <div className="space-y-6">
          {isAdmin ? (
            <Card className="border-border">
              <CardHeader>
                <CardTitle className="text-base">Créer un lien affilié ou code promo</CardTitle>
                <CardDescription>
                  Donnez un code unique à un créateur TikTok / Instagram pour suivre ses ventes en temps réel via <code className="font-mono">/boutique?ref=CODE</code>.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCode} className="grid gap-3 sm:grid-cols-6">
                  <Input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="CODE (ex: AWA10)"
                    className="font-mono uppercase"
                  />
                  <Input
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Influenceur / Parrain *"
                  />
                  <Input
                    type="tel"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="Tél. (opt.)"
                  />
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as 'INFLUENCER' | 'REFERRAL')}
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium"
                  >
                    <option value="INFLUENCER">Influenceur / Promo</option>
                    <option value="REFERRAL">Parrainage Client</option>
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      min="0"
                      max="50"
                      value={discountPercent}
                      onChange={(e) => setDiscountPercent(e.target.value)}
                      title="Remise client %"
                      placeholder="-10%"
                    />
                    <Input
                      type="number"
                      min="0"
                      max="40"
                      value={commissionPercent}
                      onChange={(e) => setCommissionPercent(e.target.value)}
                      title="Commission apporteur %"
                      placeholder="Comm %"
                    />
                  </div>
                  <Button type="submit" disabled={isPending} className="gap-1.5 rounded-xl">
                    <Plus className="size-4" aria-hidden="true" />
                    Créer
                  </Button>
                </form>
                {formMsg ? (
                  <p
                    className={`mt-3 text-xs font-medium ${
                      formMsg.type === 'ok'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-destructive'
                    }`}
                  >
                    {formMsg.text}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {initialAffiliates.map((aff) => (
              <Card key={aff.id} className="border-border">
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-primary/10 px-2.5 py-1 font-mono text-sm font-bold text-primary">
                          {aff.code}
                        </span>
                        <Badge variant={aff.type === 'INFLUENCER' ? 'default' : 'secondary'}>
                          {aff.type === 'INFLUENCER' ? 'Influenceur' : 'Parrainage'}
                        </Badge>
                        {!aff.isActive ? <Badge variant="destructive">Désactivé</Badge> : null}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-foreground">
                        {aff.ownerName}
                        {aff.ownerPhone ? (
                          <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                            (+{aff.ownerPhone})
                          </span>
                        ) : null}
                      </p>
                    </div>

                    <div className="text-right text-xs">
                      <p className="font-semibold text-foreground">-{aff.discountPercent}% client</p>
                      <p className="text-muted-foreground">
                        {aff.type === 'INFLUENCER'
                          ? `${aff.commissionPercent}% commission`
                          : `+${aff.referrerRewardMru} MRU avoir`}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">Ventes validées</p>
                      <p className="font-bold tabular-nums">{aff.usesCount}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">CA généré</p>
                      <p className="font-bold text-primary tabular-nums">
                        {formatPrice(aff.totalSalesMru, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Commission due</p>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatPrice(aff.commissionEarnedMru, currency)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => copyAffiliateLink(aff)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary hover:text-primary"
                    >
                      {copiedId === aff.id ? (
                        <>
                          <Check className="size-3.5 text-emerald-600" />
                          Lien ?ref={aff.code} copié !
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          Copier lien ?ref={aff.code}
                        </>
                      )}
                    </button>

                    {isAdmin ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleToggle(aff)}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        {aff.isActive ? 'Désactiver' : 'Réactiver'}
                      </button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-base">Paniers en attente avec numéro WhatsApp</CardTitle>
            <CardDescription>
              Dès qu&apos;un visiteur remplit son panier et saisit son téléphone sur /boutique sans valider sa commande, il apparaît ici pour une relance en 1 clic sur WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {initialAbandonedCarts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-14 text-center">
                <ShoppingBag className="size-10 text-muted-foreground/30" aria-hidden="true" />
                <p className="mt-3 text-base font-medium text-foreground">
                  Aucun panier abandonné en cours
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                {initialAbandonedCarts.map((cart) => (
                  <div
                    key={cart.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">
                          {cart.customerName || 'Visiteur Boutique'}
                        </p>
                        <span className="font-mono text-xs text-muted-foreground">
                          +{cart.customerPhone}
                        </span>
                        {cart.deliveryCity ? (
                          <Badge variant="outline" className="text-[10px]">
                            {cart.deliveryCity}
                          </Badge>
                        ) : null}
                        {cart.remindedAt ? (
                          <Badge className="bg-emerald-500/15 text-[10px] text-emerald-700 dark:text-emerald-300">
                            Relancé le{' '}
                            {new Date(cart.remindedAt).toLocaleDateString('fr-FR')}
                          </Badge>
                        ) : (
                          <Badge className="bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-300">
                            À relancer
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {cart.items
                          .map(
                            (i) =>
                              `${i.qty ?? 1}x ${i.name || 'Article'}${
                                i.variant ? ` (${i.variant})` : ''
                              }`
                          )
                          .join(' · ')}
                      </p>
                      <p className="text-sm font-bold text-primary tabular-nums">
                        {formatPrice(cart.total, currency)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRemindCart(cart)}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#128C7E]"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" />
                      Relancer sur WhatsApp
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
