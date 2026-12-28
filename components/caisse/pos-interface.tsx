'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import { checkoutAction } from '@/app/actions/caisse'
import { useCurrency } from '@/components/currency-context'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { type ProductVariant } from '@/lib/catalog'
import { formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'

type Product = {
  id: string
  name: string
  description?: string | null
  category?: string
  price: number
  stock: number
  variants?: ProductVariant[]
  image_url: string | null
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

/**
 * Interface de caisse (POS) inspirée de Square Retail & Shopify POS :
 * filtres catégories, sélecteur de variante, modes de paiement Sénégal/Mauritanie et ticket persistant.
 */
export default function PosInterface({ products }: { products: Product[] }) {
  const router = useRouter()
  const { currency } = useCurrency()

  const [cart, setCart] = useState<CartItem[]>([])
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Toutes')
  const [onlyAvailable, setOnlyAvailable] = useState(true)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Espèces')
  const [cashReceived, setCashReceived] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null)
  const [lastReceipt, setLastReceipt] = useState<{
    saleId: string
    total: number
    itemCount: number
    method: PaymentMethod
    change: number
  } | null>(null)
  const [isPending, startTransition] = useTransition()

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
  const changeDue = paymentMethod === 'Espèces' && cashNumber > total ? cashNumber - total : 0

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
      const result = await checkoutAction(payload, paymentMethod)
      if (result.success) {
        setLastReceipt({
          saleId: result.saleId || `POS-${Date.now()}`,
          total: result.total ?? total,
          itemCount: totalQty,
          method: paymentMethod,
          change: changeDue,
        })
        setCart([])
        setCashReceived('')
        router.refresh()
      } else {
        setErrorMsg(result?.error || "Une erreur est survenue lors de l'encaissement.")
      }
    })
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* COLONNE GAUCHE : RECHERCHE + CATÉGORIES + GRILLE PRODUITS TACTILE */}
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
                          Stock : {product.stock}
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-600/90 text-white">
                          Stock : {product.stock}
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

      {/* COLONNE DROITE : TICKET DE CAISSE PERSISTANT */}
      <aside className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm lg:sticky lg:top-20 lg:col-span-4 lg:h-[calc(100vh-7.5rem)]">
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-accent text-primary">
              <ShoppingCart className="size-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">Ticket en cours</h2>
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

        <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {lastReceipt && cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
              <CheckCircle2
                className="size-9 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <p className="mt-2.5 text-base font-semibold text-foreground">
                Encaissement validé !
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Ticket #{lastReceipt.saleId.slice(-6).toUpperCase()} • {lastReceipt.method}
              </p>
              <div className="mt-3 w-full space-y-1.5 rounded-xl bg-background/80 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Articles</span>
                  <span className="font-semibold">{lastReceipt.itemCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total encaissé</span>
                  <span className="font-semibold text-primary">
                    {formatPrice(lastReceipt.total, currency)}
                  </span>
                </div>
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
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-muted-foreground">
              <ShoppingCart className="size-12 opacity-20" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-foreground">Aucun article scanné</p>
              <p className="mt-1 text-xs">
                Touchez un produit à gauche pour l&apos;ajouter au ticket.
              </p>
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
                      className="flex size-8 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.variant, 1)}
                      disabled={item.quantity >= item.maxStock}
                      aria-label={`Augmenter ${item.name}`}
                      className="flex size-8 items-center justify-center rounded-md text-foreground transition-colors hover:bg-muted disabled:opacity-40"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id, item.variant)}
                    aria-label={`Supprimer ${item.name}`}
                    className="rounded-lg p-2 text-destructive transition-colors hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4 border-t border-border pt-4">
          <div>
            <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Mode de règlement
            </p>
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
          </div>

          {paymentMethod === 'Espèces' && cart.length > 0 ? (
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

          <div className="flex items-center justify-between text-xl font-bold text-foreground">
            <span>Total à payer</span>
            <span className="text-primary tabular-nums">{formatPrice(total, currency)}</span>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isPending}
            onClick={handleCheckout}
            className="flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-md transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CreditCard className="size-5" aria-hidden="true" />
            {isPending ? 'Encaissement en cours...' : "Valider l'encaissement"}
          </button>
        </div>
      </aside>

      {/* MODALE DE SÉLECTION RAPIDE DE VARIANTE (TAILLE / POINTURE) */}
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
                const alreadyInCart = cart.find((c) => makeCartKey(c.id, c.variant) === key)?.quantity ?? 0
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
    </div>
  )
}
