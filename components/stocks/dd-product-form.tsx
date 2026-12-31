'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Plus,
  Package,
  DollarSign,
  AlignLeft,
  Hash,
  ImageIcon,
  Layers,
  TrendingUp,
  Ruler,
  Flame,
  Gift,
} from 'lucide-react'
import { addProductAction } from '@/app/actions/product'
import {
  PRODUCT_CATEGORIES,
  resolveStockWithVariants,
  type ProductVariant,
} from '@/lib/catalog'
import { VariantEditor } from '@/components/stocks/variant-editor'

export interface BundleCandidate {
  id: string
  name: string
}

export function AddProductForm({
  isAdmin = false,
  catalogCandidates = [],
}: {
  isAdmin?: boolean
  catalogCandidates?: BundleCandidate[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<string>('Bazin')
  const [price, setPrice] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [stock, setStock] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [variants, setVariants] = useState<ProductVariant[]>([])

  // Options Phase 2 (Sur-mesure, Précommande, Packs)
  const [allowCustomTailoring, setAllowCustomTailoring] = useState(false)
  const [tailoringSurcharge, setTailoringSurcharge] = useState('1200')
  const [isPreorder, setIsPreorder] = useState(false)
  const [preorderEndDate, setPreorderEndDate] = useState('')
  const [bundleIds, setBundleIds] = useState<string[]>([])
  const [bundleDiscountPercent, setBundleDiscountPercent] = useState('10')

  const hasVariants = variants.length > 0
  const effectiveStock = hasVariants
    ? resolveStockWithVariants(Number(stock) || 0, variants)
    : stock

  const sellNum = parseFloat(price) || 0
  const costNum = parseFloat(purchasePrice)
  const unitMargin =
    isAdmin && !Number.isNaN(costNum) && purchasePrice.trim() !== '' && sellNum > 0
      ? sellNum - costNum
      : null

  function toggleBundleCandidate(id: string) {
    setBundleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess(false)

    startTransition(async () => {
      const result = await addProductAction(
        name,
        price,
        hasVariants ? resolveStockWithVariants(0, variants) : stock,
        description,
        imageUrl,
        {
          category,
          purchasePrice: isAdmin ? purchasePrice : null,
          variantsJson: hasVariants ? JSON.stringify(variants) : null,
          isPreorder,
          preorderEndDate: preorderEndDate || null,
          allowCustomTailoring,
          tailoringSurcharge: allowCustomTailoring ? tailoringSurcharge : 0,
          bundleProductIds: bundleIds,
          bundleDiscountPercent: Number(bundleDiscountPercent) || 10,
        }
      )

      if (!result.success) {
        setError(result.error as string)
      } else {
        setSuccess(true)
        setName('')
        setPrice('')
        setPurchasePrice('')
        setStock('')
        setDescription('')
        setImageUrl('')
        setVariants([])
        setAllowCustomTailoring(false)
        setIsPreorder(false)
        setPreorderEndDate('')
        setBundleIds([])
        router.refresh()
        setTimeout(() => setSuccess(false), 3000)
      }
    })
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-card-foreground">Ajouter un produit</h2>
        {unitMargin !== null ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              unitMargin >= 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-destructive/15 text-destructive'
            }`}
          >
            <TrendingUp className="size-3.5" aria-hidden="true" />
            Marge unitaire : {unitMargin.toLocaleString('fr-FR')} MRU (
            {Math.round((unitMargin / sellNum) * 100)}%)
          </span>
        ) : null}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="add-name" className="text-sm font-medium">
              Nom de l&apos;article
            </label>
            <div className="relative">
              <Package className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="add-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Bazin Riche Brodé Or"
                className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="add-category" className="text-sm font-medium">
              Catégorie
            </label>
            <div className="relative">
              <Layers className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <select
                id="add-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="add-price" className="text-sm font-medium">
              Prix de vente unitaire (base MRU)
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="add-price"
                type="number"
                min="1"
                step="any"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="4500"
                className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {isAdmin ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="add-cost" className="text-sm font-medium">
                Coût de revient / Prix d&apos;achat (Admin)
              </label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="add-cost"
                  type="number"
                  min="0"
                  step="any"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="Ex : 2800 (achat + fret)"
                  className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="add-stock" className="text-sm font-medium">
              Stock initial {hasVariants ? '(calculé via variantes)' : ''}
            </label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="add-stock"
                type="number"
                min="0"
                required={!hasVariants}
                readOnly={hasVariants}
                value={effectiveStock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="10"
                className={`w-full rounded-xl border border-input py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                  hasVariants ? 'bg-muted text-muted-foreground' : 'bg-background'
                }`}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="add-description" className="text-sm font-medium">
              Description (Optionnel)
            </label>
            <div className="relative">
              <AlignLeft className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="add-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tissu Getzner, coupe atelier..."
                className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <VariantEditor variants={variants} onChange={setVariants} />
          </div>

          {/* OPTIONS GROWTH PHASE 2 : SUR-MESURE, PRÉCOMMANDE & PACK */}
          <div className="grid gap-4 rounded-xl border border-border bg-muted/30 p-4 md:col-span-2 md:grid-cols-2">
            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={allowCustomTailoring}
                  onChange={(e) => setAllowCustomTailoring(e.target.checked)}
                  className="size-4 rounded border-input accent-primary"
                />
                <Ruler className="size-3.5 text-primary" aria-hidden="true" />
                Autoriser confection Sur-mesure (Bazin / Robes)
              </label>

              {allowCustomTailoring ? (
                <div className="pl-6">
                  <label className="block text-[11px] text-muted-foreground">
                    Supplément couture / broderie (base MRU)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tailoringSurcharge}
                    onChange={(e) => setTailoringSurcharge(e.target.value)}
                    className="mt-1 h-8 w-36 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold"
                  />
                </div>
              ) : null}
            </div>

            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={isPreorder}
                  onChange={(e) => setIsPreorder(e.target.checked)}
                  className="size-4 rounded border-input accent-primary"
                />
                <Flame className="size-3.5 text-amber-500" aria-hidden="true" />
                Mode Précommande / Drop (compte à rebours)
              </label>

              {isPreorder ? (
                <div className="pl-6">
                  <label className="block text-[11px] text-muted-foreground">
                    Date de fin du Drop (optionnel)
                  </label>
                  <input
                    type="datetime-local"
                    value={preorderEndDate}
                    onChange={(e) => setPreorderEndDate(e.target.value)}
                    className="mt-1 h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                  />
                </div>
              ) : null}
            </div>

            {catalogCandidates.length > 0 ? (
              <div className="space-y-2 border-t border-border pt-3 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Gift className="size-3.5 text-primary" aria-hidden="true" />
                    Articles suggérés « Compléter le look »
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-muted-foreground">Remise pack % :</span>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={bundleDiscountPercent}
                      onChange={(e) => setBundleDiscountPercent(e.target.value)}
                      className="h-7 w-14 rounded-lg border border-input bg-background px-2 text-center text-xs font-semibold"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {catalogCandidates.slice(0, 10).map((cand) => {
                    const checked = bundleIds.includes(cand.id)
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => toggleBundleCandidate(cand.id)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          checked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {cand.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="add-imageUrl" className="text-sm font-medium">
              Lien de l&apos;image (URL - Optionnel)
            </label>
            <div className="relative">
              <ImageIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="add-imageUrl"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/products/bazin-homme.png ou https://..."
                className="w-full rounded-xl border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </div>

        {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
        {success ? (
          <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
            Produit ajouté avec succès !
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 flex w-full items-center justify-center gap-2 self-end rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 md:w-auto"
        >
          <Plus className="size-4" />
          {isPending ? 'Ajout en cours...' : 'Ajouter le produit'}
        </button>
      </form>
    </div>
  )
}
