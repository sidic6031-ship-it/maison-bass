'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Ruler,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { PaymentQrCode } from '@/components/payments/payment-qr-code'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { type TailoringMeasurements } from '@/lib/catalog'
import { formatPrice } from '@/lib/data'

export interface PortalOrderData {
  id: string
  orderNumber: string
  customerName: string
  customerPhone: string | null
  deliveryCity: string
  currency: 'MRU' | 'FCFA'
  total: number
  amountPaid: number
  paymentMethod: string
  paymentStatus: string
  paymentProvider: string | null
  paymentReference: string | null
  status: string
  tailoringDetails: TailoringMeasurements | null
  items: Array<{
    name: string
    variant: string | null
    price: number
    qty: number
    isCustomTailoring?: boolean
    tailoringSurcharge?: number
  }>
  createdAt: string
}

interface GuidedPaymentState {
  provider: string
  channel: 'wave' | 'bankily'
  amount: number
  amountMru: number
  currency: 'XOF' | 'MRU'
  paymentLink?: string | null
  merchantCode?: string | null
  accountNumber?: string
  qrContent: string
}

export function PaymentPortalClient({
  initialOrder,
  shopInfo,
  apiStatus,
  redirectStatus,
  redirectProvider,
}: {
  initialOrder: PortalOrderData
  shopInfo: {
    name: string
    whatsapp: string
    waveNumber: string
    wavePaymentLink: string
    bankilyPhone: string
    bankilyMerchantCode: string
  }
  apiStatus: {
    waveApiReady: boolean
    moosylApiReady: boolean
  }
  redirectStatus?: string
  redirectProvider?: string
}) {
  const router = useRouter()
  const [order, setOrder] = useState(initialOrder)
  const [payMode, setPayMode] = useState<'FULL' | 'DEPOSIT'>('FULL')
  const [isInitiating, setIsInitiating] = useState<'wave' | 'bankily' | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)
  const [guided, setGuided] = useState<GuidedPaymentState | null>(null)
  const [txRef, setTxRef] = useState('')
  const [payerPhone, setPayerPhone] = useState(initialOrder.customerPhone || '')
  const [proofLoading, setProofLoading] = useState(false)
  const [proofSuccess, setProofSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const hasCustomOrPreorder = order.items.some((i) => i.isCustomTailoring)
  const remainingMru = Math.max(0, order.total - order.amountPaid)
  const payableMru =
    payMode === 'DEPOSIT' && order.amountPaid === 0
      ? Math.max(100, Math.round(order.total * 0.3))
      : remainingMru > 0
        ? remainingMru
        : order.total

  const waveAmountXof = Math.max(100, Math.round(payableMru * 15))
  const bankilyAmountMru = Math.max(10, Math.round(payableMru))

  useEffect(() => {
    setOrder(initialOrder)
  }, [initialOrder])

  // Vérification automatique lors du retour de Wave ou Moosyl
  useEffect(() => {
    if (redirectStatus !== 'success' || order.paymentStatus === 'PAID') return
    let active = true
    setIsVerifying(true)

    fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: order.orderNumber }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return
        if (data?.status === 'PAID') {
          setOrder((prev) => ({
            ...prev,
            paymentStatus: 'PAID',
            amountPaid: prev.total,
            paymentMethod: data.paymentMethod || prev.paymentMethod,
          }))
          router.refresh()
        }
      })
      .finally(() => {
        if (active) setIsVerifying(false)
      })

    return () => {
      active = false
    }
  }, [redirectStatus, order.orderNumber, order.paymentStatus, router])

  async function startPayment(channel: 'wave' | 'bankily') {
    setErrorMsg('')
    setProofSuccess(false)
    setIsInitiating(channel)

    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          channel,
          mode: payMode,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        setErrorMsg(data.error || "Impossible d'initialiser le paiement.")
        return
      }

      if (data.mode === 'already_paid') {
        router.refresh()
        return
      }

      if (data.mode === 'redirect' && data.checkoutUrl) {
        window.location.href = data.checkoutUrl
        return
      }

      setGuided({
        provider: data.provider,
        channel,
        amount: data.amount,
        amountMru: data.amountMru,
        currency: data.currency,
        paymentLink: data.paymentLink,
        merchantCode: data.merchantCode,
        accountNumber: data.accountNumber,
        qrContent: data.qrContent,
      })
    } catch {
      setErrorMsg('Erreur réseau lors du lancement du paiement.')
    } finally {
      setIsInitiating(null)
    }
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault()
    if (!guided) return
    setErrorMsg('')
    setProofLoading(true)

    try {
      const res = await fetch('/api/payments/submit-proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          provider: guided.provider,
          reference: txRef,
          payerPhone,
          amountPaid: guided.amountMru,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorMsg(data.error || "Impossible d'enregistrer votre référence.")
        return
      }
      setProofSuccess(true)
      setOrder((prev) => ({
        ...prev,
        paymentStatus: 'SUBMITTED',
        paymentReference: txRef,
        paymentMethod: guided.channel === 'wave' ? 'Wave' : 'Bankily',
      }))
      router.refresh()
    } catch {
      setErrorMsg('Erreur lors de la validation.')
    } finally {
      setProofLoading(false)
    }
  }

  async function copyValue(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800)
    } catch {
      // Ignore
    }
  }

  const whatsappSummaryUrl = `https://wa.me/${shopInfo.whatsapp}?text=${encodeURIComponent(
    `Bonjour ${shopInfo.name}, voici le suivi de ma commande #${order.orderNumber} (${order.customerName} — ${order.deliveryCity}).${
      order.paymentReference ? ` Réf. transaction : ${order.paymentReference}` : ''
    }`
  )}`

  const isPaid = order.paymentStatus === 'PAID'
  const isSubmitted = order.paymentStatus === 'SUBMITTED' || proofSuccess

  return (
    <div className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/boutique"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Retour à la boutique
          </Link>

          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold text-muted-foreground">
              Paiement sécurisé {shopInfo.name}
            </span>
          </div>
        </div>

        {/* Bannière statut */}
        {isVerifying ? (
          <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-accent p-4 text-sm font-medium text-primary">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            Vérification du paiement auprès de {redirectProvider === 'bankily' ? 'Bankily' : 'Wave'}...
          </div>
        ) : isPaid ? (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h1 className="text-lg font-semibold text-foreground">
                  Paiement confirmé pour la commande #{order.orderNumber} !
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Réglée via <strong>{order.paymentMethod}</strong>
                  {order.paymentReference ? ` • Réf. ${order.paymentReference}` : ''}. Notre équipe
                  prépare votre colis pour {order.deliveryCity}.
                </p>
              </div>
            </div>
            <a
              href={whatsappSummaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#128C7E]"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Suivre sur WhatsApp
            </a>
          </div>
        ) : isSubmitted ? (
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-sky-600 dark:text-sky-400" />
              <div>
                <h1 className="text-lg font-semibold text-foreground">
                  Référence enregistrée (#{order.orderNumber})
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Référence transmise : <strong className="font-mono">{order.paymentReference}</strong>.
                  Notre caisse vérifie la réception {order.paymentMethod} et confirme votre expédition.
                </p>
              </div>
            </div>
            <a
              href={whatsappSummaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#128C7E]"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Notifier sur WhatsApp
            </a>
          </div>
        ) : null}

        {redirectStatus === 'error' && !isPaid ? (
          <p className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm font-medium text-amber-800 dark:text-amber-300">
            Le paiement n&apos;a pas été finalisé. Vous pouvez réessayer ci-dessous ou choisir un autre moyen.
          </p>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* RÉCAPITULATIF COMMANDE */}
          <Card className="border-border lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Commande #{order.orderNumber}</CardTitle>
                <Badge variant={isPaid ? 'default' : 'secondary'}>
                  {isPaid ? 'Payée' : isSubmitted ? 'En vérification' : 'À régler'}
                </Badge>
              </div>
              <CardDescription>
                {order.customerName} • {order.deliveryCity}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2.5 border-b border-border pb-4 text-sm">
                {order.items.map((item, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">
                        {item.qty}× {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.variant ? `Taille : ${item.variant}` : 'Standard'}
                        {item.isCustomTailoring ? ' • Confection Sur-mesure' : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatPrice(
                        (item.price + (item.isCustomTailoring ? item.tailoringSurcharge || 0 : 0)) *
                          item.qty,
                        order.currency
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              {order.tailoringDetails ? (
                <div className="rounded-xl border border-primary/25 bg-accent/60 p-3 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-primary">
                    <Ruler className="size-3.5" aria-hidden="true" />
                    Mensurations enregistrées
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {[
                      order.tailoringDetails.shoulders &&
                        `Épaules: ${order.tailoringDetails.shoulders}`,
                      order.tailoringDetails.chest && `Poitrine: ${order.tailoringDetails.chest}`,
                      order.tailoringDetails.length && `Longueur: ${order.tailoringDetails.length}`,
                      order.tailoringDetails.sleeve && `Manche: ${order.tailoringDetails.sleeve}`,
                      order.tailoringDetails.styleNote,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              ) : null}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between font-bold text-foreground">
                  <span>Total commande</span>
                  <span className="text-primary tabular-nums">
                    {new Intl.NumberFormat('fr-FR').format(Math.round(order.total))} MRU /{' '}
                    {new Intl.NumberFormat('fr-FR').format(Math.round(order.total * 15))} FCFA
                  </span>
                </div>
                {order.amountPaid > 0 ? (
                  <div className="flex justify-between text-xs text-emerald-600 dark:text-emerald-400">
                    <span>Déjà réglé</span>
                    <span className="font-semibold">
                      {new Intl.NumberFormat('fr-FR').format(Math.round(order.amountPaid))} MRU
                    </span>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* CHOIX PAIEMENT WAVE / BANKILY */}
          <Card className="border-border lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-lg">Choisissez votre moyen de paiement</CardTitle>
              <CardDescription>
                Wave (Sénégal en FCFA) ou Bankily (Mauritanie en MRU) avec confirmation immédiate.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!isPaid ? (
                <>
                  {/* Option Acompte 30% vs Paiement intégral */}
                  {order.amountPaid === 0 ? (
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/40 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPayMode('FULL')
                          setGuided(null)
                        }}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                          payMode === 'FULL'
                            ? 'bg-background text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Payer 100% maintenant
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPayMode('DEPOSIT')
                          setGuided(null)
                        }}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                          payMode === 'DEPOSIT'
                            ? 'bg-background text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Acompte 30% {hasCustomOrPreorder ? '(Sur-mesure)' : '(Réserver)'}
                      </button>
                    </div>
                  ) : null}

                  {/* Boutons Wave & Bankily */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={isInitiating !== null}
                      onClick={() => startPayment('wave')}
                      className="flex flex-col items-start gap-1.5 rounded-2xl border-2 border-[#1DC0F2]/50 bg-[#1DC0F2]/10 p-4 text-left transition-all hover:border-[#1DC0F2] hover:bg-[#1DC0F2]/15 disabled:opacity-60"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0077B6] dark:text-[#38BDF8]">
                          <Smartphone className="size-4" aria-hidden="true" />
                          Wave Sénégal
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {apiStatus.waveApiReady ? 'API Directe' : 'QR & Lien'}
                        </Badge>
                      </div>
                      <span className="text-xl font-bold text-foreground tabular-nums">
                        {new Intl.NumberFormat('fr-FR').format(waveAmountXof)} FCFA
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {isInitiating === 'wave'
                          ? 'Connexion à Wave...'
                          : apiStatus.waveApiReady
                            ? 'Ouverture automatique de Wave'
                            : 'Payer via QR Code / lien Wave'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isInitiating !== null}
                      onClick={() => startPayment('bankily')}
                      className="flex flex-col items-start gap-1.5 rounded-2xl border-2 border-teal-500/40 bg-teal-500/10 p-4 text-left transition-all hover:border-teal-500 hover:bg-teal-500/15 disabled:opacity-60"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 dark:text-teal-300">
                          <Smartphone className="size-4" aria-hidden="true" />
                          Bankily Mauritanie
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {apiStatus.moosylApiReady ? 'API Directe' : 'B-Pay & QR'}
                        </Badge>
                      </div>
                      <span className="text-xl font-bold text-foreground tabular-nums">
                        {new Intl.NumberFormat('fr-FR').format(bankilyAmountMru)} MRU
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {isInitiating === 'bankily'
                          ? 'Connexion à Bankily...'
                          : apiStatus.moosylApiReady
                            ? 'Checkout sécurisé Moosyl'
                            : 'Payer par Code B-Pay / numéro'}
                      </span>
                    </button>
                  </div>

                  {errorMsg ? (
                    <p
                      role="alert"
                      className="rounded-xl bg-destructive/10 p-3 text-xs font-medium text-destructive"
                    >
                      {errorMsg}
                    </p>
                  ) : null}

                  {/* Vue Guidée Wave / Bankily avec QR Code + saisie de référence */}
                  {guided ? (
                    <div className="space-y-4 rounded-2xl border border-border bg-muted/35 p-5">
                      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                        <PaymentQrCode
                          value={guided.qrContent}
                          size={168}
                          label={
                            guided.channel === 'wave'
                              ? `${guided.amount} FCFA`
                              : `${guided.amount} MRU`
                          }
                        />

                        <div className="flex-1 space-y-3 text-sm">
                          <h3 className="font-semibold text-foreground">
                            {guided.channel === 'wave'
                              ? 'Régler via Wave Business'
                              : 'Régler via Bankily (BPM)'}
                          </h3>

                          {guided.channel === 'wave' ? (
                            <div className="space-y-2 text-xs text-muted-foreground">
                              {guided.paymentLink ? (
                                <a
                                  href={guided.paymentLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1DC0F2] px-4 py-2 text-xs font-bold text-slate-950 shadow-xs hover:opacity-90"
                                >
                                  Ouvrir mon application Wave
                                  <ExternalLink className="size-3.5" aria-hidden="true" />
                                </a>
                              ) : null}
                              <p>
                                Scannez le QR code ou envoyez{' '}
                                <strong className="text-foreground">
                                  {new Intl.NumberFormat('fr-FR').format(guided.amount)} FCFA
                                </strong>{' '}
                                au numéro Wave :
                              </p>
                              <div className="flex items-center gap-2">
                                <code className="rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-sm font-bold text-foreground">
                                  {guided.accountNumber}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyValue('acc', guided.accountNumber || '')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                                >
                                  {copiedKey === 'acc' ? (
                                    <>
                                      <Check className="size-3.5 text-emerald-600" />
                                      Copié
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="size-3.5" />
                                      Copier
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2 text-xs text-muted-foreground">
                              <p>
                                Dans l&apos;application <strong>Bankily</strong>, envoyez{' '}
                                <strong className="text-foreground">
                                  {new Intl.NumberFormat('fr-FR').format(guided.amount)} MRU
                                </strong>{' '}
                                {guided.merchantCode ? 'via B-Pay (Code Commerçant)' : 'au numéro'} :
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                {guided.merchantCode ? (
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-foreground">Code B-Pay :</span>
                                    <code className="rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-sm font-bold text-primary">
                                      {guided.merchantCode}
                                    </code>
                                    <button
                                      type="button"
                                      onClick={() => copyValue('bpay', guided.merchantCode || '')}
                                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium"
                                    >
                                      {copiedKey === 'bpay' ? 'Copié' : 'Copier'}
                                    </button>
                                  </div>
                                ) : null}
                                {guided.accountNumber ? (
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-foreground">Tél :</span>
                                    <code className="rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-sm font-bold text-foreground">
                                      {guided.accountNumber}
                                    </code>
                                    <button
                                      type="button"
                                      onClick={() => copyValue('bphone', guided.accountNumber || '')}
                                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium"
                                    >
                                      {copiedKey === 'bphone' ? 'Copié' : 'Copier'}
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <form
                        onSubmit={handleSubmitProof}
                        className="space-y-3 border-t border-border pt-4"
                      >
                        <p className="text-xs font-semibold text-foreground">
                          Une fois le transfert validé dans votre téléphone, entrez votre ID de
                          transaction pour validation express :
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Input
                            required
                            value={txRef}
                            onChange={(e) => setTxRef(e.target.value)}
                            placeholder={
                              guided.channel === 'wave'
                                ? 'Réf. Wave (ex: TCN4Y4...)'
                                : 'ID Transaction Bankily'
                            }
                            className="bg-background"
                          />
                          <Input
                            type="tel"
                            value={payerPhone}
                            onChange={(e) => setPayerPhone(e.target.value)}
                            placeholder="Votre numéro payeur"
                            className="bg-background"
                          />
                        </div>
                        <Button
                          type="submit"
                          disabled={proofLoading}
                          className="w-full rounded-xl font-semibold"
                        >
                          {proofLoading
                            ? 'Enregistrement...'
                            : 'Confirmer mon paiement'}
                        </Button>
                      </form>
                    </div>
                  ) : null}
                </>
              ) : null}

              <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
                <span>Besoin d&apos;aide ou paiement à la livraison ?</span>
                <a
                  href={whatsappSummaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#128C7E] hover:underline dark:text-[#25D366]"
                >
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  Écrire sur WhatsApp
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
