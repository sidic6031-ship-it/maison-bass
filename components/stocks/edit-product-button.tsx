'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Flame, Gift, Pencil, Ruler, X } from 'lucide-react'
import { updateProductAction } from '@/app/actions/product'
import {
  PRODUCT_CATEGORIES,
  resolveStockWithVariants,
  type ProductVariant,
} from '@/lib/catalog'
import { VariantEditor } from '@/components/stocks/variant-editor'

type Product = {
  id: string
  name: string
  description: string | null
  category?: string
  price: number
  purchasePrice?: number | null
  stock: number
  stockDakar?: number
  stockNouakchott?: number
  variants?: ProductVariant[]
  isPreorder?: boolean
  preorderEndDate?: string | null
  allowCustomTailoring?: boolean
  tailoringSurcharge?: number
  bundleProductIds?: string[]
  bundleDiscountPercent?: number
  image_url: string | null
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

export function EditProductButton({
  product,
  isAdmin = false,
  catalogCandidates = [],
}: {
  product: Product
  isAdmin?: boolean
  catalogCandidates?: Array<{ id: string; name: string }>
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const [variants, setVariants] = useState<ProductVariant[]>(product.variants ?? [])
  const [stockValue, setStockValue] = useState(String(product.stock))
  const [isPreorder, setIsPreorder] = useState(Boolean(product.isPreorder))
  const [preorderEndDate, setPreorderEndDate] = useState(
    toDatetimeLocalValue(product.preorderEndDate)
  )
  const [allowCustomTailoring, setAllowCustomTailoring] = useState(
    Boolean(product.allowCustomTailoring)
  )
  const [tailoringSurcharge, setTailoringSurcharge] = useState(
    String(product.tailoringSurcharge ?? 0)
  )
  const [bundleIds, setBundleIds] = useState<string[]>(product.bundleProductIds ?? [])
  const [bundleDiscountPercent, setBundleDiscountPercent] = useState(
    String(product.bundleDiscountPercent ?? 10)
  )
  const [isPending, startTransition] = useTransition()

  const hasVariants = variants.length > 0
  const displayStock = hasVariants
    ? String(resolveStockWithVariants(Number(stockValue) || 0, variants))
    : stockValue

  function handleOpen() {
    setVariants(product.variants ?? [])
    setStockValue(String(product.stock))
    setIsPreorder(Boolean(product.isPreorder))
    setPreorderEndDate(toDatetimeLocalValue(product.preorderEndDate))
    setAllowCustomTailoring(Boolean(product.allowCustomTailoring))
    setTailoringSurcharge(String(product.tailoringSurcharge ?? 0))
    setBundleIds(product.bundleProductIds ?? [])
    setBundleDiscountPercent(String(product.bundleDiscountPercent ?? 10))
    setError('')
    setIsOpen(true)
  }

  function toggleBundle(cid: string) {
    setBundleIds((prev) =>
      prev.includes(cid) ? prev.filter((item) => item !== cid) : [...prev, cid]
    )
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const formData = new FormData(e.currentTarget)

    startTransition(async () => {
      const result = await updateProductAction(product.id, formData)
      if (result.success) {
        setIsOpen(false)
        router.refresh()
      } else {
        setError(result.error || 'Impossible de modifier ce produit.')
      }
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="rounded-lg p-2 text-primary transition-colors hover:bg-accent"
        title="Modifier le produit"
        aria-label={`Modifier ${product.name}`}
      >
        <Pencil className="size-4" />
      </button>

      {isOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`edit-title-${product.id}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id={`edit-title-${product.id}`}
                className="text-lg font-semibold text-foreground"
              >
                Modifier le produit
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer"
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input type="hidden" name="variants_json" value={JSON.stringify(variants)} />
              <input type="hidden" name="bundle_ids_json" value={JSON.stringify(bundleIds)} />
              <input type="hidden" name="isPreorder" value={String(isPreorder)} />
              <input
                type="hidden"
                name="allowCustomTailoring"
                value={String(allowCustomTailoring)}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-name-${product.id}`}
                    className="text-sm font-medium text-foreground"
                  >
                    Nom
                  </label>
                  <input
                    id={`edit-name-${product.id}`}
                    name="name"
                    defaultValue={product.name}
                    required
                    className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-category-${product.id}`}
                    className="text-sm font-medium text-foreground"
                  >
                    Catégorie
                  </label>
                  <select
                    id={`edit-category-${product.id}`}
                    name="category"
                    defaultValue={product.category || 'Mode'}
                    className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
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
                <label
                  htmlFor={`edit-desc-${product.id}`}
                  className="text-sm font-medium text-foreground"
                >
                  Description
                </label>
                <textarea
                  id={`edit-desc-${product.id}`}
                  name="description"
                  rows={2}
                  defaultValue={product.description || ''}
                  className="rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-price-${product.id}`}
                    className="text-sm font-medium text-foreground"
                  >
                    Prix de vente
                  </label>
                  <input
                    id={`edit-price-${product.id}`}
                    name="price"
                    type="number"
                    min="1"
                    step="any"
                    defaultValue={product.price}
                    required
                    className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>

                {isAdmin ? (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`edit-cost-${product.id}`}
                      className="text-sm font-medium text-foreground"
                    >
                      Prix d&apos;achat
                    </label>
                    <input
                      id={`edit-cost-${product.id}`}
                      name="purchasePrice"
                      type="number"
                      min="0"
                      step="any"
                      defaultValue={product.purchasePrice ?? ''}
                      placeholder="Ex: 2800"
                      className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                    />
                  </div>
                ) : null}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-stock-${product.id}`}
                    className="text-sm font-medium text-foreground"
                  >
                    Stock {hasVariants ? '(auto)' : ''}
                  </label>
                  <input
                    id={`edit-stock-${product.id}`}
                    name="stock"
                    type="number"
                    min="0"
                    readOnly={hasVariants}
                    value={displayStock}
                    onChange={(e) => setStockValue(e.target.value)}
                    required
                    className={`h-10 rounded-xl border border-input px-3 text-sm text-foreground outline-none focus:border-primary ${
                      hasVariants ? 'bg-muted text-muted-foreground' : 'bg-background'
                    }`}
                  />
                </div>
              </div>

              <VariantEditor variants={variants} onChange={setVariants} />

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-dkr-${product.id}`}
                    className="text-xs font-medium text-foreground"
                  >
                    Stock Dakar
                  </label>
                  <input
                    id={`edit-dkr-${product.id}`}
                    name="stockDakar"
                    type="number"
                    min="0"
                    defaultValue={product.stockDakar ?? product.stock}
                    className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-nkc-${product.id}`}
                    className="text-xs font-medium text-foreground"
                  >
                    Stock Nouakchott
                  </label>
                  <input
                    id={`edit-nkc-${product.id}`}
                    name="stockNouakchott"
                    type="number"
                    min="0"
                    defaultValue={product.stockNouakchott ?? 0}
                    className="h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* OPTIONS PHASE 2 */}
              <div className="grid gap-3 rounded-xl border border-border bg-muted/30 p-3.5 text-xs sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-foreground">
                    <input
                      type="checkbox"
                      checked={allowCustomTailoring}
                      onChange={(e) => setAllowCustomTailoring(e.target.checked)}
                      className="size-4 accent-primary"
                    />
                    <Ruler className="size-3.5 text-primary" />
                    Sur-mesure disponible
                  </label>
                  {allowCustomTailoring ? (
                    <input
                      name="tailoringSurcharge"
                      type="number"
                      min="0"
                      value={tailoringSurcharge}
                      onChange={(e) => setTailoringSurcharge(e.target.value)}
                      placeholder="Supplément MRU"
                      className="h-8 w-36 rounded-lg border border-input bg-background px-2 text-xs"
                    />
                  ) : (
                    <input type="hidden" name="tailoringSurcharge" value="0" />
                  )}
                </div>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-foreground">
                    <input
                      type="checkbox"
                      checked={isPreorder}
                      onChange={(e) => setIsPreorder(e.target.checked)}
                      className="size-4 accent-primary"
                    />
                    <Flame className="size-3.5 text-amber-500" />
                    Précommande / Drop
                  </label>
                  {isPreorder ? (
                    <input
                      name="preorderEndDate"
                      type="datetime-local"
                      value={preorderEndDate}
                      onChange={(e) => setPreorderEndDate(e.target.value)}
                      className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                    />
                  ) : (
                    <input type="hidden" name="preorderEndDate" value="" />
                  )}
                </div>

                {catalogCandidates.length > 0 ? (
                  <div className="space-y-2 border-t border-border pt-2.5 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Gift className="size-3.5 text-primary" />
                        Pack « Compléter le look »
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Remise % :</span>
                        <input
                          name="bundleDiscountPercent"
                          type="number"
                          min="0"
                          max="50"
                          value={bundleDiscountPercent}
                          onChange={(e) => setBundleDiscountPercent(e.target.value)}
                          className="h-7 w-12 rounded-md border border-input bg-background px-1.5 text-center font-semibold"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {catalogCandidates
                        .filter((c) => c.id !== product.id)
                        .slice(0, 10)
                        .map((c) => {
                          const on = bundleIds.includes(c.id)
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => toggleBundle(c.id)}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                on
                                  ? 'border-primary bg-primary text-primary-foreground'
                                  : 'border-border bg-background text-muted-foreground'
                              }`}
                            >
                              {on ? '✓ ' : '+ '}
                              {c.name}
                            </button>
                          )
                        })}
                    </div>
                  </div>
                ) : (
                  <input type="hidden" name="bundleDiscountPercent" value="10" />
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={`edit-img-${product.id}`}
                  className="text-sm font-medium text-foreground"
                >
                  Image (URL ou chemin /products/...)
                </label>
                <input
                  id={`edit-img-${product.id}`}
                  name="image_url"
                  type="text"
                  defaultValue={product.image_url || ''}
                  placeholder="/products/bazin-homme.png ou https://..."
                  className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>

              {error ? (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {error}
                </p>
              ) : null}

              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {isPending ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}
