'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  MessageCircle,
  Save,
  Shield,
  Smartphone,
  Store,
  SunMoon,
  Trash2,
  Users,
} from 'lucide-react'
import { changePasswordAction, updateShopSettingsAction } from '@/app/actions/settings'
import { ThemeSegmentedControl } from '@/components/theme-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export interface ShopSettingsData {
  name: string
  whatsapp: string
  message: string
  currency: 'XOF' | 'MRU'
  waveNumber: string
  wavePaymentLink: string
  bankilyPhone: string
  bankilyMerchantCode: string
  orangeMoneyNumber: string
}

export interface StaffAccount {
  id: string
  email: string
  name: string | null
  role: string
}

const SECTIONS = [
  { id: 'apparence', label: 'Apparence (Jour / Nuit)', icon: SunMoon },
  { id: 'boutique', label: 'Profil & Devise', icon: Store },
  { id: 'paiements', label: 'Wave & Bankily', icon: Smartphone },
  { id: 'whatsapp', label: 'Commandes WhatsApp', icon: MessageCircle },
  { id: 'equipe', label: 'Équipe & Sécurité', icon: Users },
  { id: 'maintenance', label: 'Cache local', icon: AlertTriangle },
]

/**
 * Espace Paramètres structuré façon Shopify Admin / Square Settings,
 * synchronisé avec la table Shop et User de PostgreSQL.
 */
export function SettingsClient({
  initialShop,
  staffAccounts,
  currentRole,
  gatewayStatus = {
    waveApiReady: false,
    waveWebhookReady: false,
    moosylApiReady: false,
    moosylWebhookReady: false,
  },
}: {
  initialShop: ShopSettingsData
  staffAccounts: StaffAccount[]
  currentRole: string
  gatewayStatus?: {
    waveApiReady: boolean
    waveWebhookReady: boolean
    moosylApiReady: boolean
    moosylWebhookReady: boolean
  }
}) {
  const router = useRouter()
  const [isSavingShop, startSavingShop] = useTransition()
  const [isChangingPwd, startChangingPwd] = useTransition()

  // État boutique, Wave, Bankily & WhatsApp
  const [name, setName] = useState(initialShop.name)
  const [currency, setCurrency] = useState<'XOF' | 'MRU'>(initialShop.currency)
  const [whatsapp, setWhatsapp] = useState(initialShop.whatsapp)
  const [message, setMessage] = useState(initialShop.message)
  const [waveNumber, setWaveNumber] = useState(initialShop.waveNumber)
  const [wavePaymentLink, setWavePaymentLink] = useState(initialShop.wavePaymentLink)
  const [bankilyPhone, setBankilyPhone] = useState(initialShop.bankilyPhone)
  const [bankilyMerchantCode, setBankilyMerchantCode] = useState(initialShop.bankilyMerchantCode)
  const [orangeMoneyNumber, setOrangeMoneyNumber] = useState(initialShop.orangeMoneyNumber)
  const [shopFeedback, setShopFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )

  // État mot de passe
  const editableAccounts = staffAccounts.filter(
    (a) => currentRole === 'admin' || a.role === currentRole
  )
  const fallbackAccounts =
    editableAccounts.length > 0
      ? editableAccounts
      : [
          {
            id: 'fallback',
            email: currentRole === 'caissier' ? 'caisse@maisonbass.com' : 'admin@maisonbass.com',
            name: null,
            role: currentRole,
          },
        ]
  const [selectedEmail, setSelectedEmail] = useState(fallbackAccounts[0].email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // État confirmation réinitialisation cache
  const [confirmClear, setConfirmClear] = useState(false)
  const [cacheCleared, setCacheCleared] = useState(false)

  function handleSaveShop(e: React.FormEvent) {
    e.preventDefault()
    setShopFeedback(null)

    startSavingShop(async () => {
      const res = await updateShopSettingsAction({
        name,
        whatsapp,
        message,
        currency,
        waveNumber,
        wavePaymentLink,
        bankilyPhone,
        bankilyMerchantCode,
        orangeMoneyNumber,
      })

      if (res.success) {
        localStorage.setItem('mbs_whatsapp', whatsapp.replace(/\s+/g, '').trim())
        localStorage.setItem('mbs_message', message.trim())
        setShopFeedback({ type: 'ok', text: 'Paramètres Wave, Bankily & boutique enregistrés.' })
        router.refresh()
      } else {
        setShopFeedback({
          type: 'err',
          text: res.error || 'Erreur lors de la sauvegarde.',
        })
      }
    })
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwdFeedback(null)

    startChangingPwd(async () => {
      const res = await changePasswordAction({
        email: selectedEmail,
        currentPassword,
        newPassword,
      })

      if (res.success) {
        setCurrentPassword('')
        setNewPassword('')
        setPwdFeedback({
          type: 'ok',
          text: `Mot de passe mis à jour pour ${selectedEmail}.`,
        })
      } else {
        setPwdFeedback({
          type: 'err',
          text: res.error || 'Échec de la mise à jour.',
        })
      }
    })
  }

  function handleClearLocalCache() {
    localStorage.removeItem('maison_bass_client_cart')
    localStorage.removeItem('maison_bass_sales')
    localStorage.removeItem('maison_bass_products')
    localStorage.removeItem('mbs_whatsapp')
    localStorage.removeItem('mbs_message')
    setConfirmClear(false)
    setCacheCleared(true)
    setTimeout(() => setCacheCleared(false), 4000)
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* NAVIGATION LATÉRALE DES PARAMÈTRES */}
      <aside className="lg:col-span-3">
        <nav
          aria-label="Sections des paramètres"
          className="sticky top-24 flex flex-row gap-1.5 overflow-x-auto rounded-2xl border border-border bg-card p-2 lg:flex-col"
        >
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Icon className="size-4 text-primary" aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </aside>

      {/* CONTENU DES SECTIONS */}
      <div className="space-y-6 lg:col-span-9">
        {/* 0. APPARENCE JOUR / NUIT */}
        <Card id="apparence" className="scroll-mt-24 border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <SunMoon className="size-5 text-primary" aria-hidden="true" />
              Apparence (Mode Jour / Nuit)
            </CardTitle>
            <CardDescription>
              Choisissez le thème de l&apos;interface ou appuyez sur la touche{' '}
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                D
              </kbd>{' '}
              pour basculer rapidement.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeSegmentedControl />
          </CardContent>
        </Card>

        <form onSubmit={handleSaveShop} className="space-y-6">
          {/* 1. PROFIL BOUTIQUE */}
          <Card id="boutique" className="scroll-mt-24 border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Store className="size-5 text-primary" aria-hidden="true" />
                Profil de la boutique
              </CardTitle>
              <CardDescription>
                Informations générales stockées dans la table MySQL <code className="font-mono">Shop</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="shop-name" className="text-sm font-medium text-foreground">
                  Nom commercial
                </label>
                <Input
                  id="shop-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Maison B.A.S.S."
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="shop-currency" className="text-sm font-medium text-foreground">
                  Devise de référence
                </label>
                <select
                  id="shop-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'XOF' | 'MRU')}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                >
                  <option value="XOF">FCFA (XOF — Sénégal)</option>
                  <option value="MRU">Ouguiya (MRU — Mauritanie)</option>
                </select>
              </div>
            </CardContent>
          </Card>

          {/* 2. WAVE & BANKILY (PASSERELLES HYBRIDES) */}
          <Card id="paiements" className="scroll-mt-24 border-border">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Smartphone className="size-5 text-primary" aria-hidden="true" />
                    Paiements Wave (Sénégal) &amp; Bankily (Mauritanie)
                  </CardTitle>
                  <CardDescription>
                    Fonctionnement hybride : API automatique dès que vos clés Vercel sont ajoutées, ou QR Code + lien marchand + numéro en mode guidé immédiat.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* État des clés API serveur */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-muted/35 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">Wave Checkout API</span>
                    <Badge variant={gatewayStatus.waveApiReady ? 'default' : 'secondary'}>
                      {gatewayStatus.waveApiReady ? 'API Active' : 'Mode Guidé QR / Lien'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    Variables Vercel : <code className="font-mono">WAVE_API_KEY</code> &amp;{' '}
                    <code className="font-mono">WAVE_WEBHOOK_SECRET</code>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Webhook : <code className="font-mono">/api/payments/wave/webhook</code>
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-muted/35 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">Bankily (via Moosyl)</span>
                    <Badge variant={gatewayStatus.moosylApiReady ? 'default' : 'secondary'}>
                      {gatewayStatus.moosylApiReady ? 'API Active' : 'Mode Guidé B-Pay / QR'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-muted-foreground">
                    Variables Vercel : <code className="font-mono">MOOSYL_SECRET_KEY</code> &amp;{' '}
                    <code className="font-mono">MOOSYL_WEBHOOK_SECRET</code>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Webhook : <code className="font-mono">/api/payments/moosyl/webhook</code>
                  </p>
                </div>
              </div>

              {/* Coordonnées marchandes en base */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="wave-number" className="text-sm font-medium text-foreground">
                    Numéro Wave Sénégal
                  </label>
                  <Input
                    id="wave-number"
                    value={waveNumber}
                    onChange={(e) => setWaveNumber(e.target.value)}
                    placeholder="Ex : 221787173264"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wave-link" className="text-sm font-medium text-foreground">
                    Lien Wave Business (pay.wave.com/m/...)
                  </label>
                  <Input
                    id="wave-link"
                    value={wavePaymentLink}
                    onChange={(e) => setWavePaymentLink(e.target.value)}
                    placeholder="https://pay.wave.com/m/..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bankily-phone" className="text-sm font-medium text-foreground">
                    Numéro Bankily Mauritanie
                  </label>
                  <Input
                    id="bankily-phone"
                    value={bankilyPhone}
                    onChange={(e) => setBankilyPhone(e.target.value)}
                    placeholder="Ex : 41023581"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bankily-bpay" className="text-sm font-medium text-foreground">
                    Code Commerçant Bankily (B-Pay)
                  </label>
                  <Input
                    id="bankily-bpay"
                    value={bankilyMerchantCode}
                    onChange={(e) => setBankilyMerchantCode(e.target.value)}
                    placeholder="Optionnel — ex : 123456"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="om-number" className="text-sm font-medium text-foreground">
                    Numéro Orange Money Sénégal (Optionnel)
                  </label>
                  <Input
                    id="om-number"
                    value={orangeMoneyNumber}
                    onChange={(e) => setOrangeMoneyNumber(e.target.value)}
                    placeholder="Ex : 22177..."
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3. WHATSAPP & APERÇU */}
          <Card id="whatsapp" className="scroll-mt-24 border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageCircle className="size-5 text-[#25D366]" aria-hidden="true" />
                Contact &amp; Commandes WhatsApp
              </CardTitle>
              <CardDescription>
                Numéro de réception et message d&apos;accueil pour les commandes clients.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <div className="space-y-1.5">
                    <label htmlFor="shop-whatsapp" className="text-sm font-medium text-foreground">
                      Numéro WhatsApp de réception
                    </label>
                    <Input
                      id="shop-whatsapp"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      required
                      placeholder="Ex : 221787173264"
                    />
                    <p className="text-xs text-muted-foreground">
                      Incluez l&apos;indicatif sans &laquo; + &raquo; (221 pour le Sénégal, 222 pour la
                      Mauritanie).
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="shop-message" className="text-sm font-medium text-foreground">
                      Message d&apos;introduction client
                    </label>
                    <textarea
                      id="shop-message"
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      required
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Aperçu en direct du message WhatsApp */}
                <div className="rounded-2xl border border-border bg-muted/40 p-4 lg:col-span-5">
                  <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Aperçu WhatsApp client
                  </p>
                  <div className="mt-3 rounded-xl border border-emerald-500/20 bg-emerald-50 p-3.5 text-xs leading-relaxed text-slate-800 shadow-xs dark:bg-emerald-950/50 dark:text-emerald-100">
                    <p className="font-semibold">{message || '...'}</p>
                    <p className="mt-2 text-slate-600 dark:text-emerald-200/80">
                      ▫️ 1x Bazin Riche Homme — 4 500 MRU
                    </p>
                    <p className="mt-2 font-semibold">Total : 4 500 MRU</p>
                  </div>
                  <p className="mt-2.5 text-[11px] text-muted-foreground">
                    Destinataire : <span className="font-mono">wa.me/{whatsapp || '...'}</span>
                  </p>
                </div>
              </div>

              {shopFeedback ? (
                <div
                  role="status"
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ${
                    shopFeedback.type === 'ok'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'bg-destructive/10 text-destructive'
                  }`}
                >
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  <span>{shopFeedback.text}</span>
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button type="submit" disabled={isSavingShop} className="h-10 gap-2 rounded-xl px-5">
                  <Save className="size-4" aria-hidden="true" />
                  {isSavingShop ? 'Enregistrement...' : 'Enregistrer la boutique'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>

        {/* 3. ÉQUIPE & SÉCURITÉ */}
        <Card id="equipe" className="scroll-mt-24 border-border">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Shield className="size-5 text-primary" aria-hidden="true" />
                  Équipe &amp; Sécurité
                </CardTitle>
                <CardDescription>
                  Comptes autorisés à accéder au portail et mise à jour du mot de passe.
                </CardDescription>
              </div>
              <Badge variant="secondary">
                Session active : {currentRole === 'admin' ? 'Administrateur' : 'Caissier'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Liste des comptes */}
            <div className="grid gap-3 sm:grid-cols-2">
              {staffAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {acc.name || acc.email}
                    </p>
                    <p className="text-xs text-muted-foreground">{acc.email}</p>
                  </div>
                  <Badge variant={acc.role === 'admin' ? 'default' : 'outline'}>
                    {acc.role === 'admin' ? 'Admin' : 'Caissier'}
                  </Badge>
                </div>
              ))}
            </div>

            {/* Changement de mot de passe */}
            <form
              onSubmit={handleChangePassword}
              className="space-y-4 rounded-2xl border border-border bg-muted/20 p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <KeyRound className="size-4 text-primary" aria-hidden="true" />
                Modifier un mot de passe
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="pwd-email" className="text-xs font-medium text-foreground">
                    Compte ciblé
                  </label>
                  <select
                    id="pwd-email"
                    value={selectedEmail}
                    onChange={(e) => setSelectedEmail(e.target.value)}
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  >
                    {fallbackAccounts.map((acc) => (
                      <option key={acc.id} value={acc.email}>
                        {acc.email} ({acc.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pwd-current" className="text-xs font-medium text-foreground">
                    Mot de passe actuel
                  </label>
                  <Input
                    id="pwd-current"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pwd-new" className="text-xs font-medium text-foreground">
                    Nouveau mot de passe
                  </label>
                  <Input
                    id="pwd-new"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 caractères"
                  />
                </div>
              </div>

              {pwdFeedback ? (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    pwdFeedback.type === 'ok' ? 'text-emerald-600' : 'text-destructive'
                  }`}
                >
                  {pwdFeedback.text}
                </p>
              ) : null}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={isChangingPwd}
                  className="h-9 rounded-xl"
                >
                  {isChangingPwd ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* 4. MAINTENANCE / CACHE LOCAL */}
        <Card id="maintenance" className="scroll-mt-24 border-destructive/25 bg-destructive/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-destructive">
              <AlertTriangle className="size-5" aria-hidden="true" />
              Cache local du navigateur
            </CardTitle>
            <CardDescription>
              Efface uniquement les données temporaires stockées sur cet appareil (panier client,
              brouillons locaux). Vos données MySQL restent intactes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {cacheCleared ? (
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                Cache local nettoyé avec succès.
              </p>
            ) : confirmClear ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium text-destructive">
                  Confirmer le nettoyage du cache navigateur ?
                </span>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleClearLocalCache}
                  className="rounded-xl"
                >
                  Oui, nettoyer maintenant
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-xl"
                >
                  Annuler
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setConfirmClear(true)}
                className="gap-2 rounded-xl"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Vider le cache local
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
