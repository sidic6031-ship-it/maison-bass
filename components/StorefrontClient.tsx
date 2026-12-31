'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Flame,
  Gift,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { CurrencySwitcher, useCurrency } from '@/components/currency-context'
import { ManageCookiesButton } from '@/components/cookie-banner'
import { ThemeToggle } from '@/components/theme-provider'
import { formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'
import { type ProductVariant, type TailoringMeasurements } from '@/lib/catalog'
import { processOrder } from '@/app/actions'
import { validatePromoCodeAction } from '@/app/actions/marketing'

type CartLine = {
  id: string | number
  variant?: string | null
  isCustomTailoring?: boolean
  qty: number
}

export interface StorefrontProduct {
  id: string | number
  name: string
  category: string
  price: number
  stock: number
  variants?: ProductVariant[]
  isPreorder?: boolean
  preorderEndDate?: string | null
  allowCustomTailoring?: boolean
  tailoringSurcharge?: number
  bundleProductIds?: string[]
  bundleDiscountPercent?: number
  image?: string
  description?: string | null
}

export interface ShopConfig {
  name: string
  whatsapp: string
  message: string
  defaultCurrency: 'MRU' | 'FCFA'
}

type SortOption = 'recent' | 'price-asc' | 'price-desc' | 'available'

const DELIVERY_CITIES = ['Dakar', 'Nouakchott', 'Autre ville (Sénégal / Mauritanie)']
const STOREFRONT_PAYMENT_CHOICES = [
  'Wave (Sénégal)',
  'Bankily (Mauritanie)',
  'Orange Money',
  'WhatsApp (À confirmer)',
  'Espèces à la livraison',
]
const FREE_DELIVERY_THRESHOLD_MRU = 5000

function makeLineKey(
  id: string | number,
  variant?: string | null,
  isCustomTailoring?: boolean
) {
  return `${String(id)}::${(variant ?? '').trim().toLowerCase()}::${
    isCustomTailoring ? 'custom' : 'std'
  }`
}

function getAvailableStock(product: StorefrontProduct, variantLabel?: string | null): number {
  if (product.isPreorder) return Math.max(99, product.stock)
  const variants = product.variants ?? []
  if (variants.length === 0) return product.stock
  if (variantLabel) {
    const found = variants.find((v) => v.label.toLowerCase() === variantLabel.toLowerCase())
    return found ? found.stock : 0
  }
  return variants.reduce((sum, v) => sum + v.stock, 0)
}

function getDefaultVariant(product: StorefrontProduct): string | null {
  const variants = product.variants ?? []
  if (variants.length === 0) return null
  const inStock = variants.find((v) => v.stock > 0)
  return (inStock || variants[0]).label
}

function formatPreorderCountdown(iso?: string | null): string | null {
  if (!iso) return 'Précommande ouverte'
  const end = new Date(iso).getTime()
  const diff = end - Date.now()
  if (Number.isNaN(end) || diff <= 0) return 'Drop limité'
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  if (days > 0) return `Drop : ${days}j ${hours}h`
  return `Drop : ${Math.max(1, hours)}h`
}

/**
 * Vitrine e-commerce Maison B.A.S.S. inspirée des standards éditoriaux
 * (Daily Paper / Tongoro) avec aperçu rapide, variantes, devise dynamique et panier WhatsApp.
 */
export default function StorefrontClient({
  initialProducts,
  shopConfig,
  initialRefCode,
}: {
  initialProducts: StorefrontProduct[]
  shopConfig: ShopConfig
  initialRefCode?: string
}) {
  const router = useRouter()
  const { currency } = useCurrency()

  const [localProducts, setLocalProducts] = useState<StorefrontProduct[]>(initialProducts)
  const [cart, setCart] = useState<CartLine[]>([])
  const [isCartLoaded, setIsCartLoaded] = useState(false)
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})

  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Tous')
  const [sortBy, setSortBy] = useState<SortOption>('recent')

  const [isCartOpen, setIsCartOpen] = useState(false)
  const [quickViewProduct, setQuickViewProduct] = useState<StorefrontProduct | null>(null)
  const [quickViewQty, setQuickViewQty] = useState(1)
  const [quickViewVariant, setQuickViewVariant] = useState<string | null>(null)
  const [quickViewCustom, setQuickViewCustom] = useState(false)
  const [measurements, setMeasurements] = useState<TailoringMeasurements>({
    shoulders: '',
    chest: '',
    length: '',
    sleeve: '',
    styleNote: '',
  })

  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [deliveryCity, setDeliveryCity] = useState('Dakar')
  const [preferredPayment, setPreferredPayment] = useState(STOREFRONT_PAYMENT_CHOICES[0])
  const [promoInput, setPromoInput] = useState(initialRefCode || '')
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string
    discountPercent: number
  } | null>(null)
  const [promoFeedback, setPromoFeedback] = useState('')
  const [cartSessionKey, setCartSessionKey] = useState('')
  const [checkoutMode, setCheckoutMode] = useState<'online' | 'whatsapp' | null>(null)
  const [orderError, setOrderError] = useState('')
  const [lastOrderReceipt, setLastOrderReceipt] = useState<{
    whatsappUrl: string
    paymentUrl: string
    orderNumber: string
    personalReferralCode?: string | null
  } | null>(null)

  useEffect(() => {
    setLocalProducts(initialProducts)
  }, [initialProducts])

  useEffect(() => {
    let sk = localStorage.getItem('maison_bass_cart_session')
    if (!sk) {
      sk = `cart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
      localStorage.setItem('maison_bass_cart_session', sk)
    }
    setCartSessionKey(sk)

    const savedRef = initialRefCode || localStorage.getItem('maison_bass_ref') || ''
    if (savedRef) {
      localStorage.setItem('maison_bass_ref', savedRef)
      setPromoInput(savedRef)
      validatePromoCodeAction(savedRef).then((res) => {
        if (res.valid && res.code) {
          setAppliedPromo({
            code: res.code,
            discountPercent: res.discountPercent ?? 0,
          })
          setPromoFeedback(`Code ${res.code} (-${res.discountPercent}%) appliqué automatiquement`)
        }
      })
    }

    const savedCart = localStorage.getItem('maison_bass_client_cart')
    if (savedCart) {
      try {
        const parsedCart = JSON.parse(savedCart)
        if (Array.isArray(parsedCart)) setCart(parsedCart)
      } catch (e) {
        console.error('Erreur de chargement du panier', e)
      }
    }
    setIsCartLoaded(true)
  }, [])

  useEffect(() => {
    if (isCartLoaded) {
      localStorage.setItem('maison_bass_client_cart', JSON.stringify(cart))
    }
  }, [cart, isCartLoaded])

  useEffect(() => {
    if (isCartOpen || quickViewProduct) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isCartOpen, quickViewProduct])

  // Catégories dynamiques calculées à partir des vrais produits
  const categoryItems = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of localProducts) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1)
    }
    const baseOrder = ['Bazin', 'Maillots', 'Robes', 'T-shirts', 'Chaussures', 'Accessoires', 'Mode']
    const ordered = baseOrder.filter((c) => (counts.get(c) ?? 0) > 0)
    for (const key of counts.keys()) {
      if (!ordered.includes(key)) ordered.push(key)
    }
    return [
      { label: 'Tous', count: localProducts.length },
      ...ordered.map((cat) => ({ label: cat, count: counts.get(cat) ?? 0 })),
    ]
  }, [localProducts])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = localProducts.filter((p) => {
      const matchCat = activeCategory === 'Tous' || p.category === activeCategory
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      return matchCat && matchQuery
    })

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price)
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price)
    }
    if (sortBy === 'available') {
      return [...list].sort((a, b) => b.stock - a.stock)
    }
    return list
  }, [query, activeCategory, sortBy, localProducts])

  const addToCart = (
    id: string | number,
    amount = 1,
    openDrawer = true,
    explicitVariant?: string | null,
    isCustomTailoring = false
  ) => {
    const product = localProducts.find((p) => String(p.id) === String(id))
    if (!product) return

    const chosenVariant =
      explicitVariant !== undefined
        ? explicitVariant
        : selectedVariants[String(id)] ?? getDefaultVariant(product)
    const maxAvail = getAvailableStock(product, chosenVariant)
    if (maxAvail <= 0) return

    const customActive = isCustomTailoring && Boolean(product.allowCustomTailoring)
    const key = makeLineKey(id, chosenVariant, customActive)

    setCart((prev) => {
      const found = prev.find(
        (l) => makeLineKey(l.id, l.variant, l.isCustomTailoring) === key
      )
      if (found) {
        const nextQty = Math.min(maxAvail, found.qty + amount)
        return prev.map((l) =>
          makeLineKey(l.id, l.variant, l.isCustomTailoring) === key
            ? { ...l, qty: nextQty }
            : l
        )
      }
      return [
        ...prev,
        {
          id,
          variant: chosenVariant ?? null,
          isCustomTailoring: customActive,
          qty: Math.min(maxAvail, amount),
        },
      ]
    })
    setLastOrderReceipt(null)
    setOrderError('')
    if (openDrawer) setIsCartOpen(true)
  }

  const updateQty = (
    id: string | number,
    variant: string | null | undefined,
    isCustomTailoring: boolean | undefined,
    delta: number
  ) => {
    const product = localProducts.find((p) => String(p.id) === String(id))
    if (!product) return
    const maxAvail = getAvailableStock(product, variant)
    const key = makeLineKey(id, variant, isCustomTailoring)

    setCart((prev) =>
      prev
        .map((l) => {
          if (makeLineKey(l.id, l.variant, l.isCustomTailoring) === key) {
            const newQty = l.qty + delta
            if (newQty > maxAvail) return l
            return { ...l, qty: newQty }
          }
          return l
        })
        .filter((l) => l.qty > 0)
    )
  }

  const removeLine = (
    id: string | number,
    variant?: string | null,
    isCustomTailoring?: boolean
  ) => {
    const key = makeLineKey(id, variant, isCustomTailoring)
    setCart((prev) =>
      prev.filter((l) => makeLineKey(l.id, l.variant, l.isCustomTailoring) !== key)
    )
  }

  // Calcul des remises pack "Compléter le look" applicables
  const bundleDiscountByProductId = useMemo(() => {
    const map = new Map<string, number>()
    const inCartIds = new Set(cart.map((c) => String(c.id)))
    for (const id of inCartIds) {
      const p = localProducts.find((prod) => String(prod.id) === id)
      if (!p || !p.bundleProductIds?.length) continue
      const pct = Math.min(50, Math.max(0, p.bundleDiscountPercent ?? 10))
      if (pct <= 0) continue
      for (const companionId of p.bundleProductIds) {
        if (inCartIds.has(companionId) && companionId !== id) {
          map.set(companionId, Math.max(map.get(companionId) ?? 0, pct))
        }
      }
    }
    return map
  }, [cart, localProducts])

  const lines = cart
    .map((line) => {
      const product = localProducts.find((p) => String(p.id) === String(line.id))
      if (!product) return null
      const packPct = bundleDiscountByProductId.get(String(product.id)) ?? 0
      const baseUnit =
        packPct > 0 ? Math.round(product.price * (1 - packPct / 100)) : product.price
      const surcharge = line.isCustomTailoring ? product.tailoringSurcharge ?? 0 : 0
      return {
        ...line,
        product,
        packPct,
        unitPrice: baseUnit + surcharge,
      }
    })
    .filter(Boolean) as Array<
    CartLine & { product: StorefrontProduct; packPct: number; unitPrice: number }
  >

  // Articles compagnons recommandés dans le panier ("Compléter le look")
  const cartSuggestions = useMemo(() => {
    const inCartIds = new Set(lines.map((l) => String(l.product.id)))
    const seen = new Set<string>()
    const list: Array<{ product: StorefrontProduct; discountPct: number }> = []
    for (const l of lines) {
      const ids = l.product.bundleProductIds ?? []
      const pct = l.product.bundleDiscountPercent ?? 10
      for (const cid of ids) {
        if (inCartIds.has(cid) || seen.has(cid)) continue
        const comp = localProducts.find((p) => String(p.id) === cid)
        if (comp && (comp.stock > 0 || comp.isPreorder)) {
          seen.add(cid)
          list.push({ product: comp, discountPct: pct })
        }
      }
    }
    return list.slice(0, 3)
  }, [lines, localProducts])

  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0)
  const promoDiscount = appliedPromo
    ? Math.round(subtotal * (appliedPromo.discountPercent / 100))
    : 0
  const total = Math.max(0, subtotal - promoDiscount)
  const totalItems = lines.reduce((sum, l) => sum + l.qty, 0)
  const remainingForFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD_MRU - total)

  // Enregistrement silencieux de panier abandonné si le client renseigne son WhatsApp
  useEffect(() => {
    const digits = customerPhone.replace(/\D/g, '')
    if (!cartSessionKey || digits.length < 6 || lines.length === 0) return

    const timer = setTimeout(() => {
      fetch('/api/abandoned-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionKey: cartSessionKey,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim(),
          deliveryCity,
          total,
          items: lines.map((l) => ({
            id: l.product.id,
            name: l.product.name,
            variant: l.variant ?? null,
            qty: l.qty,
          })),
        }),
      }).catch(() => {})
    }, 900)

    return () => clearTimeout(timer)
  }, [cartSessionKey, customerPhone, customerName, deliveryCity, total, lines])

  async function handleApplyPromo() {
    setPromoFeedback('')
    const res = await validatePromoCodeAction(promoInput)
    if (res.valid && res.code) {
      setAppliedPromo({ code: res.code, discountPercent: res.discountPercent ?? 0 })
      localStorage.setItem('maison_bass_ref', res.code)
      setPromoFeedback(`Code ${res.code} (-${res.discountPercent}%) appliqué !`)
    } else {
      setAppliedPromo(null)
      setPromoFeedback(res.error || 'Code invalide.')
    }
  }

  const openQuickView = (product: StorefrontProduct) => {
    setQuickViewProduct(product)
    setQuickViewQty(1)
    setQuickViewVariant(selectedVariants[String(product.id)] ?? getDefaultVariant(product))
    setQuickViewCustom(false)
  }

  const submitOrder = async (mode: 'online' | 'whatsapp') => {
    if (total === 0 || checkoutMode !== null) return

    setCheckoutMode(mode)
    setOrderError('')

    const hasCustom = lines.some((l) => l.isCustomTailoring)
    const hasMeasurements = Object.values(measurements).some((v) => Boolean(v?.trim()))

    try {
      const orderPayload = {
        items: lines.map((item) => ({
          id: item.product.id,
          variant: item.variant ?? null,
          isCustomTailoring: Boolean(item.isCustomTailoring),
          qty: item.qty,
        })),
        customerName: customerName.trim() || 'Client Boutique',
        customerPhone: customerPhone.trim() || undefined,
        deliveryCity,
        currency,
        paymentMethod: mode === 'online' ? 'Wave / Bankily' : preferredPayment,
        affiliateCode: appliedPromo?.code || null,
        abandonedCartKey: cartSessionKey || null,
        tailoringDetails: hasCustom && hasMeasurements ? measurements : null,
      }

      const result = await processOrder(orderPayload)

      if (!result.success) {
        setOrderError(result.error || 'Impossible de valider la commande.')
        return
      }

      const updatedProducts = localProducts.map((product) => {
        const matchingLines = lines.filter((item) => String(item.product.id) === String(product.id))
        if (matchingLines.length === 0) return product

        let nextVariants = product.variants ? [...product.variants] : []
        let deductedTotal = 0

        for (const ml of matchingLines) {
          deductedTotal += ml.qty
          if (nextVariants.length > 0 && ml.variant) {
            nextVariants = nextVariants.map((v) =>
              v.label.toLowerCase() === ml.variant!.toLowerCase()
                ? { ...v, stock: Math.max(0, v.stock - ml.qty) }
                : v
            )
          }
        }

        const nextStock =
          nextVariants.length > 0
            ? nextVariants.reduce((sum, v) => sum + v.stock, 0)
            : Math.max(0, product.stock - deductedTotal)

        return {
          ...product,
          stock: nextStock,
          variants: nextVariants,
        }
      })

      setLocalProducts(updatedProducts)

      const orderRef = result.orderNumber || `MBS-${Date.now().toString().slice(-6)}`
      const paymentPath = `/paiement/${orderRef}`
      const fullPaymentUrl =
        typeof window !== 'undefined' ? `${window.location.origin}${paymentPath}` : paymentPath

      setCart([])
      localStorage.removeItem('maison_bass_client_cart')

      if (mode === 'online') {
        setIsCartOpen(false)
        router.push(paymentPath)
        return
      }

      const itemsText = lines
        .map(
          ({ qty, variant, isCustomTailoring, unitPrice, product }) =>
            `▫️ ${qty}x ${product.name}${variant ? ` (${variant})` : ''}${
              isCustomTailoring ? ' [Sur-mesure]' : ''
            } — ${formatPrice(unitPrice * qty, currency)}`
        )
        .join('\n')

      const clientLines = [
        `Réf. commande : *#${orderRef}*`,
        customerName.trim() ? `Client : *${customerName.trim()}*` : null,
        customerPhone.trim() ? `Téléphone : *${customerPhone.trim()}*` : null,
        `Zone de livraison : *${deliveryCity}*`,
        `Règlement souhaité : *${preferredPayment}*`,
        `Lien paiement Wave / Bankily : ${fullPaymentUrl}`,
      ].filter(Boolean) as string[]

      const introLine =
        shopConfig.message?.trim() || 'Je souhaite passer une commande depuis la boutique en ligne :'

      const message = [
        `*${shopConfig.name || 'Maison B.A.S.S.'}*`,
        '',
        introLine,
        '',
        ...clientLines,
        '',
        itemsText,
        '',
        `*Total estimé : ${formatPrice(result.total ?? total, currency)}*`,
        '',
        'Merci de me confirmer la disponibilité et les modalités de livraison.',
      ].join('\n')

      const targetPhone = shopConfig.whatsapp.replace(/\D/g, '') || '221787173264'
      const whatsappUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`
      setLastOrderReceipt({
        whatsappUrl,
        paymentUrl: paymentPath,
        orderNumber: orderRef,
        personalReferralCode: result.personalReferralCode ?? null,
      })
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
      router.refresh()
    } catch {
      setOrderError('Une erreur est survenue lors de la commande.')
    } finally {
      setCheckoutMode(null)
    }
  }

  return (
    <div className="min-h-dvh bg-background pb-16 text-foreground">
      {/* 1. EN-TÊTE UNIFIÉ AVEC L'ACCUEIL */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="bg-sidebar px-4 py-2 text-center text-xs font-medium tracking-wide text-sidebar-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="size-3.5 text-amber-300" aria-hidden="true" />
            <span>Livraison rapide Sénégal &amp; Mauritanie • Confirmation directe sur WhatsApp</span>
          </span>
        </div>

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/accueil"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Accueil</span>
            </Link>

            <Link href="/accueil" className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-xs font-semibold tracking-wider text-primary-foreground shadow-sm">
                MBS
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Maison B.A.S.S.
                </p>
                <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                  La Boutique
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:block">
              <CurrencySwitcher />
            </div>

            <ThemeToggle />

            <Link
              href="/connexion"
              className="hidden items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:inline-flex"
            >
              <Lock className="size-3.5" aria-hidden="true" />
              Gérant
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 sm:text-sm"
              aria-label="Ouvrir le panier"
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              <span>Panier</span>
              {totalItems > 0 ? (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-amber-300 text-[11px] font-bold text-slate-950">
                  {totalItems}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* 2. BANNIÈRE ÉDITORIALE DU CATALOGUE */}
        <section className="relative overflow-hidden rounded-3xl border border-border bg-sidebar px-6 py-8 text-sidebar-foreground shadow-sm sm:px-10 sm:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 size-56 rounded-full bg-sidebar-primary/30 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sidebar-border bg-sidebar-accent px-3 py-1 text-[11px] font-semibold tracking-widest text-amber-300 uppercase">
                <Sparkles className="size-3" aria-hidden="true" />
                Catalogue officiel • Stock en temps réel
              </span>
              <h1 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                Bazin Riche, Maillots &amp; Mode Urbaine
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-sidebar-foreground/80">
                Cliquez sur n&apos;importe quelle pièce pour voir les détails, ou ajoutez-la
                directement à votre panier pour finaliser sur WhatsApp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:hidden">
              <CurrencySwitcher />
            </div>
          </div>
        </section>

        {/* 3. BARRE DE DÉCOUVERTE (RECHERCHE + TRI + FILTRES AVEC COMPTEURS) */}
        <section className="mt-8 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder="Rechercher un article, une taille, un tissu..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-11 rounded-full border-border bg-card pl-10 pr-9"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-medium text-muted-foreground">
                {filtered.length} article{filtered.length > 1 ? 's' : ''}
              </span>

              <label className="sr-only" htmlFor="boutique-sort">
                Trier les articles
              </label>
              <select
                id="boutique-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-10 rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground outline-none transition-colors focus:border-primary sm:text-sm"
              >
                <option value="recent">Plus récents</option>
                <option value="available">Disponibles d&apos;abord</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
              </select>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer par catégorie"
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {categoryItems.map(({ label, count }) => {
              const active = activeCategory === label
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(label)}
                  className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium transition-all sm:text-sm ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* 4. GRILLE DE PRODUITS 3:4 PORTRAIT */}
        {filtered.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <ShoppingBag className="size-10 text-muted-foreground/40" aria-hidden="true" />
            <p className="mt-4 text-lg font-semibold text-foreground">Aucun article trouvé</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Essayez un autre mot-clé ou réinitialisez les filtres pour parcourir tout le
              catalogue.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQuery('')
                setActiveCategory('Tous')
              }}
              className="mt-5 rounded-full"
            >
              Réinitialiser les filtres
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {filtered.map((product) => {
              const soldOut = !product.isPreorder && product.stock === 0
              const lowStock = !product.isPreorder && product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD
              const inCart = cart.find((item) => String(item.id) === String(product.id))
              const dropCountdown = product.isPreorder
                ? formatPreorderCountdown(product.preorderEndDate)
                : null

              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
                >
                  <div
                    onClick={() => openQuickView(product)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openQuickView(product)
                      }
                    }}
                    aria-label={`Aperçu rapide de ${product.name}`}
                    className="relative aspect-[3/4] cursor-pointer overflow-hidden bg-muted"
                  >
                    <Image
                      src={product.image || '/placeholder.svg'}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />

                    {/* Badges supérieurs */}
                    <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="bg-background/90 backdrop-blur-sm">
                        {product.category}
                      </Badge>
                      {product.isPreorder ? (
                        <Badge className="gap-1 bg-amber-500 text-white">
                          <Flame className="size-3" aria-hidden="true" />
                          {dropCountdown}
                        </Badge>
                      ) : soldOut ? (
                        <Badge variant="destructive">Épuisé</Badge>
                      ) : lowStock ? (
                        <Badge className="bg-amber-500/95 text-white">
                          Plus que {product.stock}
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-600/90 text-white">
                          En stock ({product.stock})
                        </Badge>
                      )}
                    </div>

                    {/* Indicateurs bas gauche (Sur-mesure / Pack) */}
                    {product.allowCustomTailoring || (product.bundleProductIds?.length ?? 0) > 0 ? (
                      <div className="absolute bottom-2.5 left-2.5 flex flex-wrap gap-1">
                        {product.allowCustomTailoring ? (
                          <Badge className="gap-1 bg-primary/90 text-[10px] text-primary-foreground">
                            <Ruler className="size-3" aria-hidden="true" />
                            Sur-mesure
                          </Badge>
                        ) : null}
                        {(product.bundleProductIds?.length ?? 0) > 0 ? (
                          <Badge className="gap-1 bg-emerald-700/90 text-[10px] text-white">
                            <Gift className="size-3" aria-hidden="true" />
                            Pack -{product.bundleDiscountPercent ?? 10}%
                          </Badge>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Bouton Aperçu rapide */}
                    <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-background/90 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                      <Eye className="size-3.5" aria-hidden="true" />
                      Aperçu
                    </span>

                    {soldOut ? (
                      <div className="pointer-events-none absolute inset-0 bg-background/45 backdrop-blur-[1px]" />
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col p-3.5 sm:p-4">
                    <h2 className="line-clamp-1 text-sm font-semibold text-foreground sm:text-base">
                      {product.name}
                    </h2>
                    {product.description ? (
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {product.description}
                      </p>
                    ) : null}

                    <p className="mt-2.5 text-base font-bold text-primary sm:text-lg">
                      {formatPrice(product.price, currency)}
                    </p>

                    {product.variants && product.variants.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label={`Tailles pour ${product.name}`}>
                        {product.variants.map((v) => {
                          const currentChosen =
                            selectedVariants[String(product.id)] ?? getDefaultVariant(product)
                          const isSelected = currentChosen === v.label
                          const vOut = v.stock === 0
                          return (
                            <button
                              key={v.label}
                              type="button"
                              disabled={vOut}
                              onClick={() =>
                                setSelectedVariants((prev) => ({
                                  ...prev,
                                  [String(product.id)]: v.label,
                                }))
                              }
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                                isSelected
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : vOut
                                    ? 'cursor-not-allowed border-border/50 text-muted-foreground/40 line-through'
                                    : 'border-border bg-background text-foreground hover:border-primary/50'
                              }`}
                            >
                              {v.label}
                            </button>
                          )
                        })}
                      </div>
                    ) : null}

                    <div className="mt-auto pt-3">
                      <Button
                        type="button"
                        onClick={() => addToCart(product.id, 1, true)}
                        disabled={soldOut}
                        variant={inCart ? 'secondary' : 'default'}
                        className="h-10 w-full rounded-xl text-xs font-semibold transition-all active:scale-95 sm:text-sm"
                      >
                        {soldOut ? (
                          'Rupture de stock'
                        ) : inCart ? (
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            Dans le panier ({cart
                              .filter((item) => String(item.id) === String(product.id))
                              .reduce((s, item) => s + item.qty, 0)})
                          </span>
                        ) : (
                          'Ajouter au panier'
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>

      {/* 5. MODALE D'APERÇU RAPIDE (QUICK VIEW) */}
      {quickViewProduct ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setQuickViewProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative grid w-full max-w-3xl overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:grid-cols-2 sm:rounded-3xl"
          >
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Fermer l'aperçu"
              className="absolute right-3 top-3 z-10 rounded-full bg-background/90 p-2 text-foreground shadow-sm transition-colors hover:bg-muted"
            >
              <X className="size-4" />
            </button>

            <div className="relative aspect-[4/4] w-full bg-muted sm:aspect-[3/4]">
              <Image
                src={quickViewProduct.image || '/placeholder.svg'}
                alt={quickViewProduct.name}
                fill
                sizes="(max-width: 640px) 100vw, 400px"
                className="object-cover"
                priority
              />
            </div>

            <div className="flex max-h-[82vh] flex-col justify-between overflow-y-auto p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{quickViewProduct.category}</Badge>
                  <span className="text-xs font-medium text-muted-foreground">
                    {quickViewProduct.isPreorder
                      ? formatPreorderCountdown(quickViewProduct.preorderEndDate)
                      : quickViewProduct.stock > 0
                        ? `${quickViewProduct.stock} disponible${quickViewProduct.stock > 1 ? 's' : ''}`
                        : 'Rupture de stock'}
                  </span>
                </div>

                <h2
                  id="quick-view-title"
                  className="mt-3 text-xl font-semibold text-foreground sm:text-2xl"
                >
                  {quickViewProduct.name}
                </h2>

                <p className="mt-2 text-2xl font-bold text-primary">
                  {formatPrice(
                    quickViewProduct.price +
                      (quickViewCustom ? quickViewProduct.tailoringSurcharge ?? 0 : 0),
                    currency
                  )}
                </p>

                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {quickViewProduct.description ||
                    'Pièce sélectionnée par Maison B.A.S.S. Disponible pour expédition au Sénégal et en Mauritanie.'}
                </p>
              </div>

              <div className="mt-5 space-y-3 border-t border-border pt-4">
                {quickViewProduct.variants && quickViewProduct.variants.length > 0 ? (
                  <div>
                    <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      Choisir la taille / variante
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {quickViewProduct.variants.map((v) => {
                        const selected = quickViewVariant === v.label
                        const vOut = !quickViewProduct.isPreorder && v.stock === 0
                        return (
                          <button
                            key={v.label}
                            type="button"
                            disabled={vOut}
                            onClick={() => {
                              setQuickViewVariant(v.label)
                              if (!quickViewProduct.isPreorder) {
                                setQuickViewQty((q) => Math.min(Math.max(1, v.stock), q))
                              }
                            }}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                              selected
                                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                : vOut
                                  ? 'cursor-not-allowed border-border/50 text-muted-foreground/40 line-through'
                                  : 'border-border bg-background text-foreground hover:border-primary/50'
                            }`}
                          >
                            {v.label}{' '}
                            {!quickViewProduct.isPreorder ? (
                              <span className="opacity-75">({v.stock})</span>
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : null}

                {/* OPTION SUR-MESURE BAZIN / CÉRÉMONIES */}
                {quickViewProduct.allowCustomTailoring ? (
                  <div className="space-y-2.5 rounded-2xl border border-primary/25 bg-accent/50 p-3.5">
                    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <Ruler className="size-3.5 text-primary" aria-hidden="true" />
                        Confection Sur-mesure
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-primary">
                          + {formatPrice(quickViewProduct.tailoringSurcharge ?? 0, currency)}
                        </span>
                        <input
                          type="checkbox"
                          checked={quickViewCustom}
                          onChange={(e) => setQuickViewCustom(e.target.checked)}
                          className="size-4 accent-primary"
                        />
                      </span>
                    </label>

                    {quickViewCustom ? (
                      <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                        <input
                          type="text"
                          value={measurements.shoulders || ''}
                          onChange={(e) =>
                            setMeasurements((m) => ({ ...m, shoulders: e.target.value }))
                          }
                          placeholder="Épaules (cm)"
                          className="h-8 rounded-lg border border-border bg-background px-2.5 outline-none focus:border-primary"
                        />
                        <input
                          type="text"
                          value={measurements.chest || ''}
                          onChange={(e) =>
                            setMeasurements((m) => ({ ...m, chest: e.target.value }))
                          }
                          placeholder="Poitrine (cm)"
                          className="h-8 rounded-lg border border-border bg-background px-2.5 outline-none focus:border-primary"
                        />
                        <input
                          type="text"
                          value={measurements.length || ''}
                          onChange={(e) =>
                            setMeasurements((m) => ({ ...m, length: e.target.value }))
                          }
                          placeholder="Longueur (cm)"
                          className="h-8 rounded-lg border border-border bg-background px-2.5 outline-none focus:border-primary"
                        />
                        <input
                          type="text"
                          value={measurements.sleeve || ''}
                          onChange={(e) =>
                            setMeasurements((m) => ({ ...m, sleeve: e.target.value }))
                          }
                          placeholder="Manche (cm)"
                          className="h-8 rounded-lg border border-border bg-background px-2.5 outline-none focus:border-primary"
                        />
                        <input
                          type="text"
                          value={measurements.styleNote || ''}
                          onChange={(e) =>
                            setMeasurements((m) => ({ ...m, styleNote: e.target.value }))
                          }
                          placeholder="Coupe / broderie souhaitée..."
                          className="col-span-2 h-8 rounded-lg border border-border bg-background px-2.5 outline-none focus:border-primary"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* PACK "COMPLÉTER LE LOOK" */}
                {(quickViewProduct.bundleProductIds?.length ?? 0) > 0 ? (
                  <div className="space-y-2 rounded-2xl border border-border bg-muted/40 p-3">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Gift className="size-3.5 text-primary" aria-hidden="true" />
                      Complétez votre tenue (-{quickViewProduct.bundleDiscountPercent ?? 10}%)
                    </p>
                    <div className="space-y-1.5">
                      {quickViewProduct.bundleProductIds!.map((cid) => {
                        const companion = localProducts.find((p) => String(p.id) === cid)
                        if (!companion || (companion.stock === 0 && !companion.isPreorder)) {
                          return null
                        }
                        const pct = quickViewProduct.bundleDiscountPercent ?? 10
                        const packPrice = Math.round(companion.price * (1 - pct / 100))
                        return (
                          <div
                            key={cid}
                            className="flex items-center justify-between gap-2 rounded-xl bg-background px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">
                                {companion.name}
                              </p>
                              <p className="text-[11px] text-primary">
                                {formatPrice(packPrice, currency)}{' '}
                                <span className="text-muted-foreground line-through">
                                  {formatPrice(companion.price, currency)}
                                </span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart(quickViewProduct.id, quickViewQty, false, quickViewVariant, quickViewCustom)
                                addToCart(companion.id, 1, true)
                                setQuickViewProduct(null)
                              }}
                              className="shrink-0 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                            >
                              + Ajouter pack
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : null}

                {getAvailableStock(quickViewProduct, quickViewVariant) > 0 ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-foreground">Quantité</span>
                      <div className="flex items-center rounded-xl border border-border bg-muted/50 p-1">
                        <button
                          type="button"
                          onClick={() => setQuickViewQty((q) => Math.max(1, q - 1))}
                          className="flex size-8 items-center justify-center rounded-lg bg-background text-foreground shadow-sm hover:bg-accent"
                          aria-label="Diminuer la quantité"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-9 text-center text-sm font-semibold">{quickViewQty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickViewQty((q) =>
                              Math.min(
                                getAvailableStock(quickViewProduct, quickViewVariant),
                                q + 1
                              )
                            )
                          }
                          className="flex size-8 items-center justify-center rounded-lg bg-background text-foreground shadow-sm hover:bg-accent"
                          aria-label="Augmenter la quantité"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={() => {
                        addToCart(
                          quickViewProduct.id,
                          quickViewQty,
                          true,
                          quickViewVariant,
                          quickViewCustom
                        )
                        setQuickViewProduct(null)
                      }}
                      className="h-12 w-full rounded-xl text-sm font-semibold"
                    >
                      Ajouter au panier —{' '}
                      {formatPrice(
                        (quickViewProduct.price +
                          (quickViewCustom ? quickViewProduct.tailoringSurcharge ?? 0 : 0)) *
                          quickViewQty,
                        currency
                      )}
                    </Button>
                  </>
                ) : (
                  <Button type="button" disabled className="h-12 w-full rounded-xl">
                    Article momentanément épuisé
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* 6. OVERLAY DU PANIER */}
      {isCartOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm transition-opacity"
          onClick={() => setIsCartOpen(false)}
        />
      ) : null}

      {/* 7. TIROIR PANIER WHATSAPP */}
      <aside
        aria-label="Panier d'achat"
        className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-background shadow-2xl transition-transform duration-300 ease-in-out ${
          isCartOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <ShoppingBag className="size-5 text-primary" aria-hidden="true" />
            Mon Panier ({totalItems})
          </h2>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Fermer le panier"
            className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {lastOrderReceipt && lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center space-y-4 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                <CheckCircle2 className="size-8" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                Commande #{lastOrderReceipt.orderNumber} enregistrée !
              </h3>
              {lastOrderReceipt.personalReferralCode ? (
                <div className="rounded-xl border border-primary/25 bg-accent/60 p-3 text-xs">
                  <p className="font-semibold text-primary">
                    Votre code parrainage personnel :{' '}
                    <span className="font-mono font-bold">
                      {lastOrderReceipt.personalReferralCode}
                    </span>
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Partagez-le : -10% pour vos proches et +500 MRU d&apos;avoir pour vous !
                  </p>
                </div>
              ) : null}
              <p className="max-w-xs text-sm text-muted-foreground">
                Vous pouvez payer immédiatement par Wave / Bankily ou confirmer sur WhatsApp.
              </p>
              <Link
                href={lastOrderReceipt.paymentUrl}
                onClick={() => setIsCartOpen(false)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-md hover:bg-primary/90"
              >
                <Smartphone className="size-4" aria-hidden="true" />
                Régler par Wave / Bankily
              </Link>
              <a
                href={lastOrderReceipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#128C7E]"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                Ouvrir WhatsApp maintenant
              </a>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setLastOrderReceipt(null)
                  setIsCartOpen(false)
                }}
                className="rounded-full"
              >
                Retour au catalogue
              </Button>
            </div>
          ) : lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center space-y-4 text-center text-muted-foreground">
              <ShoppingBag className="size-16 opacity-20" aria-hidden="true" />
              <p className="text-lg font-medium text-foreground">Votre panier est vide</p>
              <p className="text-sm">Découvrez nos collections et ajoutez vos pièces favorites.</p>
              <Button
                type="button"
                onClick={() => setIsCartOpen(false)}
                variant="outline"
                className="mt-2 rounded-full"
              >
                Continuer mes achats
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Barre de progression livraison offerte */}
              <div className="rounded-xl border border-primary/20 bg-accent/50 p-3 text-xs">
                {remainingForFreeDelivery > 0 ? (
                  <p className="font-medium text-foreground">
                    Plus que{' '}
                    <strong className="text-primary">
                      {formatPrice(remainingForFreeDelivery, currency)}
                    </strong>{' '}
                    pour bénéficier de la livraison offerte (Dakar / Nouakchott)
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    <Truck className="size-4" aria-hidden="true" />
                    Livraison offerte débloquée !
                  </p>
                )}
              </div>

              {lines.map(({ id, variant, isCustomTailoring, qty, product, packPct, unitPrice }) => (
                <div
                  key={makeLineKey(id, variant, isCustomTailoring)}
                  className="flex gap-4 rounded-2xl border border-border/80 bg-card p-3"
                >
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                    <Image
                      src={product.image || '/placeholder.svg'}
                      alt={product.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="line-clamp-1 text-sm font-semibold text-foreground">
                          {product.name}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                          {product.category}
                          {variant ? ` • Taille : ${variant}` : ''}
                          {isCustomTailoring ? ' • Sur-mesure' : ''}
                        </p>
                        {packPct > 0 ? (
                          <span className="inline-block rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Remise pack -{packPct}%
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(id, variant, isCustomTailoring)}
                        aria-label={`Retirer ${product.name}`}
                        className="p-1 text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-border bg-muted/50 p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQty(id, variant, isCustomTailoring, -1)}
                          aria-label="Retirer un exemplaire"
                          className="flex size-7 items-center justify-center rounded-md bg-background text-foreground shadow-sm transition-colors hover:bg-accent"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(id, variant, isCustomTailoring, 1)}
                          aria-label="Ajouter un exemplaire"
                          className="flex size-7 items-center justify-center rounded-md bg-background text-foreground shadow-sm transition-colors hover:bg-accent"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>

                      <p className="text-sm font-bold text-primary">
                        {formatPrice(unitPrice * qty, currency)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Cross-sell "Compléter le look" */}
              {cartSuggestions.length > 0 ? (
                <div className="space-y-2 rounded-2xl border border-border bg-muted/30 p-3.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Gift className="size-3.5 text-primary" aria-hidden="true" />
                    Complétez votre tenue à prix pack
                  </p>
                  <div className="space-y-2">
                    {cartSuggestions.map(({ product: comp, discountPct }) => (
                      <div
                        key={comp.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{comp.name}</p>
                          <p className="text-[11px] text-primary">
                            {formatPrice(
                              Math.round(comp.price * (1 - discountPct / 100)),
                              currency
                            )}{' '}
                            (-{discountPct}%)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(comp.id, 1, false)}
                          className="shrink-0 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
                        >
                          + Ajouter
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Informations client sans inscription obligatoire */}
              <div className="space-y-3 rounded-2xl border border-border bg-muted/40 p-4">
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Coordonnées &amp; livraison
                </p>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Votre nom complet"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Téléphone WhatsApp (ex: +221 77 ... / +222 ...)"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  />
                  <select
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    aria-label="Zone de livraison"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  >
                    {DELIVERY_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                  <select
                    value={preferredPayment}
                    onChange={(e) => setPreferredPayment(e.target.value)}
                    aria-label="Moyen de paiement souhaité"
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  >
                    {STOREFRONT_PAYMENT_CHOICES.map((m) => (
                      <option key={m} value={m}>
                        Paiement : {m}
                      </option>
                    ))}
                  </select>

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Code promo ou parrainage (ex: BASS10)"
                      className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs uppercase text-foreground outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="shrink-0 rounded-xl border border-primary bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                    >
                      Appliquer
                    </button>
                  </div>
                  {promoFeedback ? (
                    <p
                      className={`text-xs font-medium ${
                        appliedPromo ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'
                      }`}
                    >
                      {promoFeedback}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>

        {lines.length > 0 ? (
          <div className="space-y-2.5 border-t border-border bg-card p-6 shadow-[0_-4px_15px_-5px_rgba(0,0,0,0.05)]">
            {orderError ? (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 p-2.5 text-xs font-medium text-destructive"
              >
                {orderError}
              </p>
            ) : null}

            <div className="space-y-1">
              {appliedPromo && promoDiscount > 0 ? (
                <div className="flex items-center justify-between text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <span>Remise {appliedPromo.code} (-{appliedPromo.discountPercent}%)</span>
                  <span>-{formatPrice(promoDiscount, currency)}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between text-base font-bold">
                <span className="text-foreground">Total commande</span>
                <span className="text-lg text-primary">{formatPrice(total, currency)}</span>
              </div>
            </div>

            <Button
              type="button"
              onClick={() => submitOrder('online')}
              disabled={checkoutMode !== null}
              className="h-12 w-full gap-2 rounded-2xl bg-primary text-sm font-bold text-primary-foreground shadow-md hover:bg-primary/90 disabled:opacity-60"
            >
              <Smartphone className="size-4.5" aria-hidden="true" />
              {checkoutMode === 'online'
                ? 'Création du paiement...'
                : 'Payer en ligne (Wave / Bankily)'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>

            <Button
              type="button"
              onClick={() => submitOrder('whatsapp')}
              disabled={checkoutMode !== null}
              className="h-11 w-full gap-2 rounded-2xl bg-[#25D366] text-sm font-bold text-white shadow-sm hover:bg-[#128C7E] disabled:opacity-60"
            >
              <MessageCircle className="size-4.5" aria-hidden="true" />
              {checkoutMode === 'whatsapp' ? 'Préparation...' : 'Finaliser sur WhatsApp'}
            </Button>
          </div>
        ) : null}
      </aside>

      <footer className="mx-auto mt-14 max-w-7xl border-t border-border px-4 pt-6 text-xs text-muted-foreground sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p>© {new Date().getFullYear()} Maison B.A.S.S. — Sénégal &amp; Mauritanie</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/mentions-legales" className="hover:text-foreground">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="hover:text-foreground">
              Confidentialité
            </Link>
            <Link href="/cgu" className="hover:text-foreground">
              CGU
            </Link>
            <ManageCookiesButton className="text-xs text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline" />
          </div>
        </div>
      </footer>
    </div>
  )
}
