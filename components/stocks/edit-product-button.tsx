'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, X } from 'lucide-react'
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
  variants?: ProductVariant[]
  image_url: string | null
}

export function EditProductButton({
  product,
  isAdmin = false,
}: {
  product: Product
  isAdmin?: boolean
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const [variants, setVariants] = useState<ProductVariant[]>(product.variants ?? [])
  const [stockValue, setStockValue] = useState(String(product.stock))
  const [isPending, startTransition] = useTransition()

  const hasVariants = variants.length > 0
  const displayStock = hasVariants
    ? String(resolveStockWithVariants(Number(stockValue) || 0, variants))
    : stockValue

  function handleOpen() {
    setVariants(product.variants ?? [])
    setStockValue(String(product.stock))
    setError('')
    setIsOpen(true)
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
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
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
              <input
                type="hidden"
                name="variants_json"
                value={JSON.stringify(variants)}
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
