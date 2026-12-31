'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingCart,
  Smartphone,
  Store,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react'
import { checkoutAction } from '@/app/actions/caisse'
import {
  closeRegisterSessionAction,
  openRegisterSessionAction,
} from '@/app/actions/cash-register'
import { useCurrency } from '@/components/currency-context'
import { PaymentQrCode } from '@/components/payments/payment-qr-code'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type BranchName, type ProductVariant } from '@/lib/catalog'
import { formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'

type Product = {
  id: string
  name: string
  description?: string | null
  category?: string
  price: number
  stock: number
  stockDakar?: number
  stockNouakchott?: number
  variants?: ProductVariant[]
  image_url: string | null
}

type PosCustomer = {
  id: string
  name: string
  phone: string
  debtBalance: number
}

export interface OpenRegisterSessionInfo {
  id: string
  branch: BranchName
  openedBy: string
  openingFloat: number
  expectedCash: number
  expectedWave: number
  expectedOrangeMoney: number
  expectedBankily: number
  expectedCard: number
  ticketsCount: number
  openedAt: string
}

type CartItem = {
  id: string
  variant: string | null
  name: string
  price: number
  quantity: number
  maxStock: number
}

type PaymentMethod = 'Espèces' | 'Wave' | 'Orange Money' | 'Bankily' | 'Carte'

const PAYMENT_METHODS: Array<{ id: PaymentMethod; label: string; icon: typeof Banknote }> = [
  { id: 'Espèces', label: 'Espèces', icon: Banknote },
  { id: 'Wave', label: 'Wave', icon: Smartphone },
  { id: 'Orange Money', label: 'Orange Money', icon: Smartphone },
  { id: 'Bankily', label: 'Bankily', icon: Smartphone },
  { id: 'Carte', label: 'Carte', icon: CreditCard },
]

function makeCartKey(id: string, variant: string | null) {
  return `${id}::${(variant ?? '').toLowerCase()}`
}

export default function PosInterface({
  products,
  customers = [],
  openSessions = [],
  shopPaymentInfo = {
    waveNumber: '221787173264',
    wavePaymentLink: '',
    bankilyPhone: '41023581',
    bankilyMerchantCode: '',
  },
}: {
  products: Product[]
  customers?: PosCustomer[]
  openSessions?: OpenRegisterSessionInfo[]
  shopPaymentInfo?: {
    waveNumber: string
    wavePaymentLink: string
    bankilyPhone: string
    bankilyMerchantCode: string
  }
}) {
  const router = useRouter()
  const { currency } = useCurrency()

  const [activeBranch, setActiveBranch] = useState<BranchName>('Dakar')
  const [cart, setCart] = useState<CartItem[]>([])
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Toutes')
  const [onlyAvailable, setOnlyAvailable] = useState(true)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Espèces')
  const [cashReceived, setCashReceived] = useState('')
  const [paymentRef, setPaymentRef] = useState('')
  const [showQrModal, setShowQrModal] = useState(false)

  // Client & Crédit Boutique
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [newClientName, setNewClientName] = useState('')
  const [newClientPhone, setNewClientPhone] = useState('')
  const [isCreditSale, setIsCreditSale] = useState(false)
  const [depositMru, setDepositMru] = useState('')
  const [dueDate, setDueDate] = useState('')

  // Modales ouverture / clôture caisse
  const [registerModal, setRegisterModal] = useState<'open' | 'close' | null>(null)
  const [openingFloatInput, setOpeningFloatInput] = useState('0')
  const [countedCashInput, setCountedCashInput] = useState('')
  const [registerNotes, setRegisterNotes] = useState('')
  const [registerFeedback, setRegisterFeedback] = useState('')

  const [errorMsg, setErrorMsg] = useState('')
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null)
  const [lastReceipt, setLastReceipt] = useState<{
    saleId: string
    total: number
    amountPaid: number
    itemCount: number
    method: PaymentMethod
    change: number
    isPartial: boolean
    branch: BranchName
  } | null>(null)
  const [isPending, startTransition] = useTransition()

  const currentSession = useMemo(
    () => openSessions.find((s) => s.branch === activeBranch) || null,
    [openSessions, activeBranch]
  )

  const categoryTabs = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category || 'Mode')))
    return ['Toutes', ...cats]
  }, [products])

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      const matchAvail = !onlyAvailable || p.stock > 0
      const matchCat = activeCategory === 'Toutes' || (p.category || 'Mode') === activeCategory
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)
      return matchAvail && matchCat && matchQuery
    })
  }, [products, query, activeCategory, onlyAvailable])

  const addSpecificToCart = (product: Product, variantLabel: string | null, variantStock?: number) => {
    const maxAvail = variantStock ?? product.stock
    if (maxAvail <= 0) return

    setErrorMsg('')
    setLastReceipt(null)
    const key = makeCartKey(product.id, variantLabel)

    setCart((prevCart) => {
      const existingItem = prevCart.find(
        (item) => makeCartKey(item.id, item.variant) === key
      )
      if (existingItem) {
        if (existingItem.quantity >= maxAvail) return prevCart
        return prevCart.map((item) =>
          makeCartKey(item.id, item.variant) === key
            ? { ...item, quantity: item.quantity + 1, maxStock: maxAvail }
            : item
        )
      }
      return [
        ...prevCart,
        {
          id: product.id,
          variant: variantLabel,
          name: product.name,
          price: product.price,
          quantity: 1,
          maxStock: maxAvail,
        },
      ]
    })
  }

  const handleProductClick = (product: Product) => {
    if (product.stock <= 0) return
    const variants = product.variants ?? []
    if (variants.length > 0) {
      setVariantPickerProduct(product)
      return
    }
    addSpecificToCart(product, null, product.stock)
  }

  const updateQuantity = (id: string, variant: string | null, delta: number) => {
    const key = makeCartKey(id, variant)
    setCart((prevCart) =>
      prevCart
        .map((item) => {
          if (makeCartKey(item.id, item.variant) === key) {
            const nextQty = Math.min(item.maxStock, item.quantity + delta)
            return { ...item, quantity: nextQty }
          }
          return item
        })
        .filter((item) => item.quantity > 0)
    )
  }

  const removeFromCart = (id: string, variant: string | null) => {
    const key = makeCartKey(id, variant)
    setCart((prevCart) =>
      prevCart.filter((item) => makeCartKey(item.id, item.variant) !== key)
    )
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0)

  const cashNumber = parseFloat(cashReceived) || 0
  const changeDue =
    !isCreditSale && paymentMethod === 'Espèces' && cashNumber > total ? cashNumber - total : 0

  const effectiveAmountNow = isCreditSale
    ? Math.max(0, Math.min(total, parseFloat(depositMru) || 0))
    : total

  const counterQrValue = useMemo(() => {
    const targetMru = effectiveAmountNow > 0 ? effectiveAmountNow : total
    if (paymentMethod === 'Wave') {
      const xof = Math.max(100, Math.round(targetMru * 15))
      if (shopPaymentInfo.wavePaymentLink) {
        return shopPaymentInfo.wavePaymentLink
      }
      const phone = shopPaymentInfo.waveNumber.replace(/\D/g, '') || '221787173264'
      return `https://pay.wave.com/m/${phone}?amount=${xof}`
    }
    if (paymentMethod === 'Bankily') {
      const mru = Math.max(10, Math.round(targetMru))
      if (shopPaymentInfo.bankilyMerchantCode) {
        return `BANKILY:BPAY:${shopPaymentInfo.bankilyMerchantCode}:${mru}:MRU`
      }
      const phone = shopPaymentInfo.bankilyPhone.replace(/\D/g, '') || '41023581'
      return `BANKILY:${phone}:${mru}:MRU`
    }
    return ''
  }, [paymentMethod, effectiveAmountNow, total, shopPaymentInfo])

  function handleCheckout() {
    if (cart.length === 0 || isPending) return
    setErrorMsg('')

    const payload = cart.map(({ id, variant, name, price, quantity }) => ({
      id,
      variant,
      name,
      price,
      quantity,
    }))

    startTransition(async () => {
      const result = await checkoutAction(payload, {
        paymentMethod,
        branch: activeBranch,
        customerId: selectedCustomerId || null,
        customerName: newClientName || undefined,
        customerPhone: newClientPhone || undefined,
        isCreditSale,
        amountPaid: isCreditSale ? effectiveAmountNow : total,
        dueDate: isCreditSale && dueDate ? dueDate : null,
        paymentReference: paymentRef || null,
      })

      if (result.success) {
        const paid = result.amountPaid ?? total
        setLastReceipt({
          saleId: result.saleId || `POS-${Date.now()}`,
          total: result.total ?? total,
          amountPaid: paid,
          itemCount: totalQty,
          method: paymentMethod,
          change: changeDue,
          isPartial: paid < (result.total ?? total),
          branch: activeBranch,
        })
        setCart([])
        setCashReceived('')
        setPaymentRef('')
        setDepositMru('')
        setDueDate('')
        setIsCreditSale(false)
        setSelectedCustomerId('')
        setNewClientName('')
        setNewClientPhone('')
        router.refresh()
      } else {
        setErrorMsg(result?.error || "Une erreur est survenue lors de l'encaissement.")
      }
    })
  }

  function handleOpenRegister(e: React.FormEvent) {
    e.preventDefault()
    setRegisterFeedback('')
    startTransition(async () => {
      const res = await openRegisterSessionAction({
        branch: activeBranch,
        openingFloat: Number(openingFloatInput || 0),
        notes: registerNotes,
      })
      if (!res.success) {
        setRegisterFeedback(res.error || 'Erreur ouverture caisse.')
      } else {
        setRegisterModal(null)
        setOpeningFloatInput('0')
        setRegisterNotes('')
        router.refresh()
      }
    })
  }

  function handleCloseRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!currentSession) return
    setRegisterFeedback('')
    startTransition(async () => {
      const res = await closeRegisterSessionAction({
        sessionId: currentSession.id,
        countedCash: Number(countedCashInput || 0),
        notes: registerNotes,
      })
      if (!res.success) {
        setRegisterFeedback(res.error || 'Erreur clôture caisse.')
      } else {
        setRegisterModal(null)
        setCountedCashInput('')
        setRegisterNotes('')
        router.refresh()
      }
    })
  }

  const countedCashNum = parseFloat(countedCashInput || '0') || 0
  const liveVariance = currentSession ? countedCashNum - currentSession.expectedCash : 0

  return (
    <div className="space-y-4">
      {/* BANDEAU BOUTIQUE ACTIVE & SESSION CAISSE */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Store className="size-4 text-primary" aria-hidden="true" />
            Point de vente :
          </span>
          <div className="inline-flex rounded-xl border border-border bg-muted/60 p-0.5">
            {(['Dakar', 'Nouakchott'] as const).map((branch) => {
              const active = activeBranch === branch
              return (
                <button
                  key={branch}
                  type="button"
                  onClick={() => {
                    setActiveBranch(branch)
                    if (branch === 'Dakar' && paymentMethod === 'Bankily') {
                      setPaymentMethod('Wave')
                    } else if (branch === 'Nouakchott' && paymentMethod === 'Wave') {
                      setPaymentMethod('Bankily')
                    }
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {branch}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentSession ? (
            <>
              <Badge className="gap-1.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Unlock className="size-3" aria-hidden="true" />
                Caisse {activeBranch} ouverte ({currentSession.openedBy}) • Attendu espèces :{' '}
                {formatPrice(currentSession.expectedCash, currency)}
              </Badge>
              <button
                type="button"
                onClick={() => {
                  setRegisterFeedback('')
                  setCountedCashInput(String(Math.round(currentSession.expectedCash)))
                  setRegisterModal('close')
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Lock className="size-3.5" aria-hidden="true" />
                Clôturer la caisse
              </button>
            </>
          ) : (
            <>
              <Badge variant="outline" className="text-xs text-muted-foreground">
                Caisse {activeBranch} non ouverte
              </Badge>
              <button
                type="button"
                onClick={() => {
                  setRegisterFeedback('')
                  setRegisterModal('open')
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Unlock className="size-3.5" aria-hidden="true" />
                Ouvrir le fond de caisse
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* COLONNE GAUCHE : CATALOGUE */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher un article en caisse..."
                  className="h-11 rounded-xl bg-background pl-10 pr-9"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyAvailable(true)}
                  className={`h-10 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                    onlyAvailable
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  En stock ({products.filter((p) => p.stock > 0).length})
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyAvailable(false)}
                  className={`h-10 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                    !onlyAvailable
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Tout ({products.length})
                </button>
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {categoryTabs.map((cat) => {
                const active = activeCategory === cat
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <ShoppingCart className="size-10 text-muted-foreground/30" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-foreground">Aucun produit disponible</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Ajustez votre recherche ou réapprovisionnez vos articles depuis l&apos;inventaire.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((product) => {
                const qtyInCart = cart
                  .filter((c) => c.id === product.id)
                  .reduce((sum, c) => sum + c.quantity, 0)
                const soldOut = product.stock === 0
                const lowStock = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD
                const hasVariants = (product.variants?.length ?? 0) > 0
                const maxedOut = !hasVariants && qtyInCart >= product.stock
                const branchQty =
                  activeBranch === 'Nouakchott'
                    ? product.stockNouakchott ?? product.stock
                    : product.stockDakar ?? product.stock

                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleProductClick(product)}
                    disabled={soldOut || maxedOut}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-card text-left transition-all ${
                      qtyInCart > 0
                        ? 'border-primary ring-2 ring-primary/20 shadow-md'
                        : 'border-border shadow-sm hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md'
                    } disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden border-b border-border bg-muted">
                      {product.image_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                          Sans image
                        </div>
                      )}

                      <div className="absolute left-2 top-2">
                        {soldOut ? (
                          <Badge variant="destructive">Rupture</Badge>
                        ) : lowStock ? (
                          <Badge className="bg-amber-500/95 text-white">
                            {activeBranch === 'Nouakchott' ? 'NKC' : 'DKR'}: {branchQty} / {product.stock}
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-600/90 text-white">
                            {activeBranch === 'Nouakchott' ? 'NKC' : 'DKR'}: {branchQty} / {product.stock}
                          </Badge>
                        )}
                      </div>

                      {qtyInCart > 0 ? (
                        <span className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-md">
                          {qtyInCart}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3.5">
                      <div>
                        <span className="line-clamp-1 text-sm font-semibold text-foreground">
                          {product.name}
                        </span>
                        {hasVariants ? (
                          <span className="mt-0.5 line-clamp-1 block text-[11px] font-medium text-primary">
                            Tailles : {product.variants!.map((v) => v.label).join(' · ')}
                          </span>
                        ) : product.description ? (
                          <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                            {product.description}
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-2.5 block text-sm font-bold text-primary tabular-nums sm:text-base">
                        {formatPrice(product.price, currency)}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* COLONNE DROITE : TICKET DE CAISSE */}
        <aside className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm lg:sticky lg:top-20 lg:col-span-4 lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto">
          <div className="flex items-center justify-between border-b border-border pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-accent text-primary">
                <ShoppingCart className="size-4.5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Ticket {activeBranch}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {totalQty} article{totalQty > 1 ? 's' : ''} sélectionné{totalQty > 1 ? 's' : ''}
                </p>
              </div>
            </div>
            {cart.length > 0 ? (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
              >
                Vider
              </button>
            ) : null}
          </div>

          <div className="my-4 flex-1 space-y-3">
            {lastReceipt && cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                <CheckCircle2
                  className="size-9 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-base font-semibold text-foreground">
                  {lastReceipt.isPartial ? 'Vente à crédit enregistrée !' : 'Encaissement validé !'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ticket #{lastReceipt.saleId.slice(-6).toUpperCase()} • {lastReceipt.branch} •{' '}
                  {lastReceipt.method}
                </p>
                <div className="mt-3 w-full space-y-1.5 rounded-xl bg-background/80 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total ticket</span>
                    <span className="font-semibold">{formatPrice(lastReceipt.total, currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Encaissé</span>
                    <span className="font-semibold text-primary">
                      {formatPrice(lastReceipt.amountPaid, currency)}
                    </span>
                  </div>
                  {lastReceipt.isPartial ? (
                    <div className="flex justify-between text-amber-700 dark:text-amber-300">
                      <span>Reste dû (Crédit)</span>
                      <span className="font-semibold">
                        {formatPrice(lastReceipt.total - lastReceipt.amountPaid, currency)}
                      </span>
                    </div>
                  ) : null}
                  {lastReceipt.change > 0 ? (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                      <span>Monnaie rendue</span>
                      <span className="font-semibold">
                        {formatPrice(lastReceipt.change, currency)}
                      </span>
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setLastReceipt(null)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  <Receipt className="size-3.5" aria-hidden="true" />
                  Nouvelle vente
                </button>
              </div>
            ) : cart.length === 0 ? (
              <div className="flex min-h-[140px] flex-col items-center justify-center text-center text-muted-foreground">
                <ShoppingCart className="size-10 opacity-20" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-foreground">Aucun article scanné</p>
                <p className="mt-1 text-xs">Touchez un produit à gauche.</p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={makeCartKey(item.id, item.variant)}
                  className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/35 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="line-clamp-1 text-sm font-semibold text-foreground">
                        {item.name}
                        {item.variant ? (
                          <span className="ml-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                            {item.variant}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatPrice(item.price, currency)} / unité
                      </span>
                    </div>
                    <span className="whitespace-nowrap text-sm font-bold text-foreground tabular-nums">
                      {formatPrice(item.price * item.quantity, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.variant, -1)}
                        aria-label={`Diminuer ${item.name}`}
                        className="flex size-7 items-center justify-center rounded-md text-foreground hover:bg-muted"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-7 text-center text-sm font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.variant, 1)}
                        disabled={item.quantity >= item.maxStock}
                        aria-label={`Augmenter ${item.name}`}
                        className="flex size-7 items-center justify-center rounded-md text-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id, item.variant)}
                      aria-label={`Supprimer ${item.name}`}
                      className="rounded-lg p-1.5 text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3.5 border-t border-border pt-3.5">
            <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UserCheck className="size-3.5 text-primary" aria-hidden="true" />
                  Client (CRM / Crédit)
                </span>
                <button
                  type="button"
                  onClick={() => setIsCreditSale((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    isCreditSale
                      ? 'bg-amber-500 text-white'
                      : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Clock className="size-3" aria-hidden="true" />
                  {isCreditSale ? 'Crédit / Tranches ACTIF' : 'Passer en Crédit'}
                </button>
              </div>

              {customers.length > 0 ? (
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  aria-label="Client enregistré"
                  className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary"
                >
                  <option value="">-- Client de passage ou nouveau --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (+{c.phone}){c.debtBalance > 0 ? ` — Dû ${c.debtBalance} MRU` : ''}
                    </option>
                  ))}
                </select>
              ) : null}

              {!selectedCustomerId ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Nom client"
                    className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus:border-primary"
                  />
                  <input
                    type="tel"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    placeholder="Tél. WhatsApp"
                    className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus:border-primary"
                  />
                </div>
              ) : null}

              {isCreditSale ? (
                <div className="grid grid-cols-2 gap-2 border-t border-border pt-2">
                  <div>
                    <label className="block text-[10px] font-medium text-muted-foreground">
                      Acompte reçu (base MRU)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={total}
                      value={depositMru}
                      onChange={(e) => setDepositMru(e.target.value)}
                      placeholder="0"
                      className="mt-0.5 h-8 w-full rounded-lg border border-input bg-background px-2 text-xs font-semibold outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-muted-foreground">
                      Échéance solde
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="mt-0.5 h-8 w-full rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-primary"
                    />
                  </div>
                </div>
              ) : null}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Mode de règlement
                </p>
                {(paymentMethod === 'Wave' || paymentMethod === 'Bankily') && cart.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                  >
                    <QrCode className="size-3" aria-hidden="true" />
                    QR {paymentMethod}
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PAYMENT_METHODS.map(({ id, label, icon: Icon }) => {
                  const active = paymentMethod === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition-all ${
                        active
                          ? 'border-primary bg-accent text-primary'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  )
                })}
              </div>

              {paymentMethod === 'Wave' ||
              paymentMethod === 'Bankily' ||
              paymentMethod === 'Orange Money' ? (
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder={`Réf. transaction ${paymentMethod} (optionnel)`}
                  className="mt-2 h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus:border-primary"
                />
              ) : null}
            </div>

            {!isCreditSale && paymentMethod === 'Espèces' && cart.length > 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 p-2.5">
                <div className="flex-1">
                  <label
                    htmlFor="pos-cash-received"
                    className="block text-[11px] font-medium text-muted-foreground"
                  >
                    Montant reçu (base)
                  </label>
                  <input
                    id="pos-cash-received"
                    type="number"
                    min="0"
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                    placeholder={String(total)}
                    className="mt-0.5 w-full bg-transparent text-sm font-semibold text-foreground outline-none tabular-nums"
                  />
                </div>
                <div className="border-l border-border pl-3 text-right">
                  <span className="block text-[11px] text-muted-foreground">Monnaie à rendre</span>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatPrice(changeDue, currency)}
                  </span>
                </div>
              </div>
            ) : null}

            {errorMsg ? (
              <p
                role="alert"
                className="rounded-xl bg-destructive/10 p-2.5 text-xs font-medium text-destructive"
              >
                {errorMsg}
              </p>
            ) : null}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xl font-bold text-foreground">
                <span>{isCreditSale ? 'Total ticket' : 'Total à payer'}</span>
                <span className="text-primary tabular-nums">{formatPrice(total, currency)}</span>
              </div>
              {isCreditSale ? (
                <div className="flex items-center justify-between text-xs font-medium text-amber-700 dark:text-amber-300">
                  <span>Reste dû en crédit :</span>
                  <span className="font-bold tabular-nums">
                    {formatPrice(Math.max(0, total - effectiveAmountNow), currency)}
                  </span>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={cart.length === 0 || isPending}
              onClick={handleCheckout}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CreditCard className="size-5" aria-hidden="true" />
              {isPending
                ? 'Validation en cours...'
                : isCreditSale
                  ? 'Enregistrer vente à crédit'
                  : "Valider l'encaissement"}
            </button>
          </div>
        </aside>
      </div>

      {/* MODALE OUVERTURE / CLÔTURE CAISSE */}
      {registerModal ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setRegisterModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {registerModal === 'open'
                    ? `Ouvrir la caisse — ${activeBranch}`
                    : `Clôturer la caisse — ${activeBranch}`}
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {registerModal === 'open'
                    ? 'Déclarez le fond de caisse initial en espèces avant d’encaisser.'
                    : 'Comparez le comptage physique des espèces avec les encaissements enregistrés.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRegisterModal(null)}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            {registerModal === 'open' ? (
              <form onSubmit={handleOpenRegister} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Fond de caisse initial (base MRU)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    required
                    value={openingFloatInput}
                    onChange={(e) => setOpeningFloatInput(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Note (optionnel)</label>
                  <Input
                    value={registerNotes}
                    onChange={(e) => setRegisterNotes(e.target.value)}
                    placeholder="Ex: Shift matin"
                  />
                </div>
                {registerFeedback ? (
                  <p className="text-xs font-medium text-destructive">{registerFeedback}</p>
                ) : null}
                <Button type="submit" disabled={isPending} className="w-full rounded-xl">
                  Confirmer l&apos;ouverture
                </Button>
              </form>
            ) : currentSession ? (
              <form onSubmit={handleCloseRegister} className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-muted/40 p-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Fond initial</p>
                    <p className="font-semibold tabular-nums">
                      {formatPrice(currentSession.openingFloat, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Tickets encaissés</p>
                    <p className="font-semibold tabular-nums">{currentSession.ticketsCount}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Attendu Espèces</p>
                    <p className="font-bold text-foreground tabular-nums">
                      {formatPrice(currentSession.expectedCash, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Attendu Wave</p>
                    <p className="font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                      {formatPrice(currentSession.expectedWave, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Attendu Bankily</p>
                    <p className="font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
                      {formatPrice(currentSession.expectedBankily, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Attendu OM / Carte</p>
                    <p className="font-semibold tabular-nums">
                      {formatPrice(
                        currentSession.expectedOrangeMoney + currentSession.expectedCard,
                        currency
                      )}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Espèces comptées dans le tiroir (base MRU)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    required
                    value={countedCashInput}
                    onChange={(e) => setCountedCashInput(e.target.value)}
                  />
                  <p
                    className={`text-xs font-semibold ${
                      liveVariance === 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    Écart constaté : {liveVariance >= 0 ? '+' : ''}
                    {formatPrice(liveVariance, currency)}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">
                    Remarque clôture (optionnel)
                  </label>
                  <Input
                    value={registerNotes}
                    onChange={(e) => setRegisterNotes(e.target.value)}
                    placeholder="RAS / justificatif écart..."
                  />
                </div>

                {registerFeedback ? (
                  <p className="text-xs font-medium text-destructive">{registerFeedback}</p>
                ) : null}

                <Button type="submit" disabled={isPending} className="w-full rounded-xl">
                  Valider la clôture
                </Button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* MODALE SÉLECTEUR DE VARIANTE */}
      {variantPickerProduct ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pos-variant-title"
          onClick={() => setVariantPickerProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="pos-variant-title" className="text-base font-semibold text-foreground">
                  {variantPickerProduct.name}
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Touchez la taille ou pointure à ajouter au ticket
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVariantPickerProduct(null)}
                aria-label="Fermer"
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {(variantPickerProduct.variants ?? []).map((v) => {
                const key = makeCartKey(variantPickerProduct.id, v.label)
                const alreadyInCart =
                  cart.find((c) => makeCartKey(c.id, c.variant) === key)?.quantity ?? 0
                const remaining = Math.max(0, v.stock - alreadyInCart)
                return (
                  <button
                    key={v.label}
                    type="button"
                    disabled={remaining <= 0}
                    onClick={() => {
                      addSpecificToCart(variantPickerProduct, v.label, v.stock)
                      setVariantPickerProduct(null)
                    }}
                    className="flex flex-col items-center justify-center rounded-xl border border-border bg-background px-3 py-3 transition-all hover:border-primary hover:bg-accent disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="text-sm font-bold text-foreground">{v.label}</span>
                    <span className="mt-0.5 text-[11px] text-muted-foreground">
                      {remaining > 0 ? `${remaining} dispo` : 'Épuisé'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* MODALE QR CODE COMPTOIR WAVE / BANKILY */}
      {showQrModal && counterQrValue ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowQrModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center shadow-2xl"
          >
            <div className="flex w-full items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">
                Scanner pour payer ({paymentMethod})
              </h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <PaymentQrCode
              value={counterQrValue}
              size={220}
              label={
                paymentMethod === 'Wave'
                  ? `${new Intl.NumberFormat('fr-FR').format(Math.round((effectiveAmountNow || total) * 15))} FCFA`
                  : `${new Intl.NumberFormat('fr-FR').format(Math.round(effectiveAmountNow || total))} MRU`
              }
            />

            <p className="text-xs text-muted-foreground">
              {paymentMethod === 'Wave'
                ? `Numéro Wave : ${shopPaymentInfo.waveNumber}`
                : shopPaymentInfo.bankilyMerchantCode
                  ? `Code B-Pay : ${shopPaymentInfo.bankilyMerchantCode} • Tél : ${shopPaymentInfo.bankilyPhone}`
                  : `Numéro Bankily : ${shopPaymentInfo.bankilyPhone}`}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
