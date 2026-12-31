'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  BadgePercent,
  CheckCircle2,
  Clock,
  CreditCard,
  MessageCircle,
  Ruler,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import {
  adjustStoreCreditAction,
  recordDebtInstallmentAction,
  upsertCustomerAction,
} from '@/app/actions/customers'
import { useCurrency } from '@/components/currency-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { type TailoringMeasurements } from '@/lib/catalog'
import { formatPrice } from '@/lib/data'

export interface CrmCustomerItem {
  id: string
  name: string
  phone: string
  city: string | null
  measurements: TailoringMeasurements | null
  creditBalance: number
  debtBalance: number
  totalSpent: number
  notes: string | null
  ordersCount: number
  openSales: Array<{
    id: string
    total: number
    amountPaid: number
    dueDate: string | null
    createdAt: string
  }>
  createdAt: string
}

type CrmTab = 'all' | 'debt' | 'tailoring'

export function CustomersClient({
  initialCustomers,
  shopName,
  waveNumber,
  bankilyCode,
}: {
  initialCustomers: CrmCustomerItem[]
  shopName: string
  waveNumber: string
  bankilyCode: string
}) {
  const router = useRouter()
  const { currency } = useCurrency()
  const [isPending, startTransition] = useTransition()

  const [tab, setTab] = useState<CrmTab>('all')
  const [query, setQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  // Création / modification client
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newCity, setNewCity] = useState('Dakar')
  const [newNotes, setNewNotes] = useState('')
  const [formMsg, setFormMsg] = useState('')

  // Modale encaissement tranche Crédit Boutique
  const [payingCustomer, setPayingCustomer] = useState<CrmCustomerItem | null>(null)
  const [selectedSaleId, setSelectedSaleId] = useState<string>('')
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('Wave')
  const [payRef, setPayRef] = useState('')
  const [payError, setPayError] = useState('')

  const stats = useMemo(() => {
    const totalClients = initialCustomers.length
    const totalDebt = initialCustomers.reduce((s, c) => s + c.debtBalance, 0)
    const debtorsCount = initialCustomers.filter((c) => c.debtBalance > 0).length
    const totalCredits = initialCustomers.reduce((s, c) => s + c.creditBalance, 0)
    const tailoredCount = initialCustomers.filter((c) => c.measurements !== null).length
    return { totalClients, totalDebt, debtorsCount, totalCredits, tailoredCount }
  }, [initialCustomers])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return initialCustomers.filter((c) => {
      if (tab === 'debt' && c.debtBalance <= 0) return false
      if (tab === 'tailoring' && !c.measurements) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.city ?? '').toLowerCase().includes(q)
      )
    })
  }, [initialCustomers, tab, query])

  function handleCreateCustomer(e: React.FormEvent) {
    e.preventDefault()
    setFormMsg('')
    startTransition(async () => {
      const res = await upsertCustomerAction({
        name: newName,
        phone: newPhone,
        city: newCity,
        notes: newNotes,
      })
      if (!res.success) {
        setFormMsg(res.error || 'Erreur lors de la création.')
      } else {
        setNewName('')
        setNewPhone('')
        setNewNotes('')
        setShowCreate(false)
        router.refresh()
      }
    })
  }

  function openPaymentModal(customer: CrmCustomerItem) {
    setPayingCustomer(customer)
    setSelectedSaleId(customer.openSales[0]?.id || '')
    setPayAmount(String(Math.round(customer.debtBalance)))
    setPayMethod('Wave')
    setPayRef('')
    setPayError('')
  }

  function handleRecordInstallment(e: React.FormEvent) {
    e.preventDefault()
    if (!payingCustomer) return
    setPayError('')
    startTransition(async () => {
      const res = await recordDebtInstallmentAction({
        customerId: payingCustomer.id,
        saleId: selectedSaleId || undefined,
        amountMru: Number(payAmount),
        paymentMethod: payMethod,
        reference: payRef,
      })
      if (!res.success) {
        setPayError(res.error || "Impossible d'encaisser la tranche.")
      } else {
        setPayingCustomer(null)
        router.refresh()
      }
    })
  }

  function handleAddBonusCredit(customer: CrmCustomerItem, bonusMru: number) {
    startTransition(async () => {
      await adjustStoreCreditAction({ customerId: customer.id, deltaMru: bonusMru })
      router.refresh()
    })
  }

  function buildWhatsAppReminderUrl(c: CrmCustomerItem) {
    const cleanPhone = c.phone.replace(/\D/g, '')
    const amountStr = formatPrice(c.debtBalance, currency)
    const payHints = [
      waveNumber ? `Wave : ${waveNumber}` : null,
      bankilyCode ? `Bankily : ${bankilyCode}` : null,
    ]
      .filter(Boolean)
      .join(' | ')

    const text = [
      `Bonjour *${c.name}*,`,
      ``,
      `Rappel cordial de *${shopName}* concernant votre solde Crédit Boutique de *${amountStr}*.`,
      payHints ? `Vous pouvez régler à tout moment via ${payHints}.` : null,
      `Merci pour votre fidélité !`,
    ]
      .filter(Boolean)
      .join('\n')

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
  }

  return (
    <div className="flex flex-col gap-6">
      {/* KPIS CRM & CRÉDITS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Fichier clients</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.totalClients}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Users className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Crédits à recouvrer ({stats.debtorsCount})
              </p>
              <p className="mt-1.5 text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatPrice(stats.totalDebt, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Clock className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Avoirs boutique actifs</p>
              <p className="mt-1.5 text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatPrice(stats.totalCredits, currency)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <BadgePercent className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Fiches Sur-mesure</p>
              <p className="mt-1.5 text-2xl font-semibold text-foreground tabular-nums">
                {stats.tailoredCount}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Ruler className="size-5" aria-hidden="true" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* BARRE D'OUTILS */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, téléphone ou ville..."
            className="h-10 rounded-xl bg-background pl-10 pr-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-muted/50 p-1">
            {[
              { id: 'all' as const, label: `Tous (${stats.totalClients})` },
              { id: 'debt' as const, label: `Crédits (${stats.debtorsCount})` },
              { id: 'tailoring' as const, label: `Mensurations (${stats.tailoredCount})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  tab === item.id
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="h-10 gap-2 rounded-xl"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            Nouveau client
          </Button>
        </div>
      </div>

      {/* FORMULAIRE CRÉATION RAPIDE CLIENT */}
      {showCreate ? (
        <form
          onSubmit={handleCreateCustomer}
          className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:grid-cols-4"
        >
          <Input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nom complet *"
          />
          <Input
            required
            type="tel"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="Téléphone WhatsApp *"
          />
          <Input
            value={newCity}
            onChange={(e) => setNewCity(e.target.value)}
            placeholder="Ville (Dakar, Nouakchott...)"
          />
          <div className="flex gap-2">
            <Input
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Notes (VIP, taille...)"
            />
            <Button type="submit" disabled={isPending} className="shrink-0 rounded-xl">
              Créer
            </Button>
          </div>
          {formMsg ? (
            <p className="text-xs font-medium text-destructive sm:col-span-4">{formMsg}</p>
          ) : null}
        </form>
      ) : null}

      {/* LISTE DES CLIENTS */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <Users className="size-10 text-muted-foreground/30" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-foreground">Aucun client trouvé</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Les clients s&apos;ajoutent automatiquement depuis /boutique, /caisse ou le bouton ci-dessus.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((customer) => (
            <Card key={customer.id} className="border-border">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-foreground">{customer.name}</h3>
                      {customer.city ? (
                        <Badge variant="outline" className="text-[10px]">
                          {customer.city}
                        </Badge>
                      ) : null}
                      {customer.measurements ? (
                        <Badge className="gap-1 bg-primary/10 text-primary">
                          <Ruler className="size-3" aria-hidden="true" />
                          Sur-mesure
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      +{customer.phone} • {customer.ordersCount} opération(s)
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Total réglé</p>
                    <p className="text-sm font-bold text-foreground tabular-nums">
                      {formatPrice(customer.totalSpent, currency)}
                    </p>
                  </div>
                </div>

                {/* Soldes Crédit & Avoir */}
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Solde Crédit Boutique</p>
                    <p
                      className={`mt-0.5 text-sm font-bold tabular-nums ${
                        customer.debtBalance > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {customer.debtBalance > 0
                        ? formatPrice(customer.debtBalance, currency)
                        : 'À jour (0)'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Avoir Boutique (Fidélité)</p>
                    <p className="mt-0.5 text-sm font-bold text-primary tabular-nums">
                      {formatPrice(customer.creditBalance, currency)}
                    </p>
                  </div>
                </div>

                {/* Mensurations si enregistrées */}
                {customer.measurements ? (
                  <div className="rounded-xl border border-border/80 bg-background p-3 text-xs">
                    <p className="font-semibold text-foreground">Mensurations enregistrées</p>
                    <p className="mt-1 text-muted-foreground">
                      {[
                        customer.measurements.shoulders &&
                          `Épaules: ${customer.measurements.shoulders}`,
                        customer.measurements.chest && `Poitrine: ${customer.measurements.chest}`,
                        customer.measurements.waist && `Taille: ${customer.measurements.waist}`,
                        customer.measurements.length && `Longueur: ${customer.measurements.length}`,
                        customer.measurements.sleeve && `Manche: ${customer.measurements.sleeve}`,
                      ]
                        .filter(Boolean)
                        .join(' · ') || customer.measurements.styleNote}
                    </p>
                  </div>
                ) : null}

                {/* Actions rapides */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  {customer.debtBalance > 0 ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openPaymentModal(customer)}
                        className="gap-1.5 rounded-xl text-xs"
                      >
                        <Wallet className="size-3.5" aria-hidden="true" />
                        Encaisser tranche
                      </Button>
                      <a
                        href={buildWhatsAppReminderUrl(customer)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#25D366] px-3 text-xs font-semibold text-white hover:bg-[#128C7E]"
                      >
                        <MessageCircle className="size-3.5" aria-hidden="true" />
                        Relancer WhatsApp
                      </a>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      Aucune dette en cours
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleAddBonusCredit(customer, 500)}
                    className="ml-auto rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    + {formatPrice(500, currency)} Avoir
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* MODALE D'ENCAISSEMENT DE TRANCHE */}
      {payingCustomer ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPayingCustomer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Encaisser une tranche — {payingCustomer.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Solde dû : {formatPrice(payingCustomer.debtBalance, currency)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingCustomer(null)}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleRecordInstallment} className="mt-4 space-y-4">
              {payingCustomer.openSales.length > 0 ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Ticket / Crédit associé
                  </label>
                  <select
                    value={selectedSaleId}
                    onChange={(e) => setSelectedSaleId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium"
                  >
                    {payingCustomer.openSales.map((s) => (
                      <option key={s.id} value={s.id}>
                        Ticket #{s.id.slice(-6).toUpperCase()} — Reste{' '}
                        {formatPrice(Math.max(0, s.total - s.amountPaid), currency)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Montant encaissé (base MRU)
                </label>
                <Input
                  type="number"
                  min="1"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Mode</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-background px-3 text-xs font-medium"
                  >
                    <option value="Wave">Wave</option>
                    <option value="Bankily">Bankily</option>
                    <option value="Orange Money">Orange Money</option>
                    <option value="Espèces">Espèces</option>
                    <option value="Carte">Carte</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Référence (optionnel)</label>
                  <Input
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Ex: TCN..."
                  />
                </div>
              </div>

              {payError ? (
                <p className="text-xs font-medium text-destructive">{payError}</p>
              ) : null}

              <Button type="submit" disabled={isPending} className="w-full gap-2 rounded-xl">
                <CreditCard className="size-4" aria-hidden="true" />
                {isPending ? 'Enregistrement...' : 'Valider le règlement'}
              </Button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}
