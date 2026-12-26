'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, X } from 'lucide-react'
import { updateProductAction } from '@/app/actions/product'

type Product = {
  id: string
  name: string
  description: string | null
  price: number
  stock: number
  image_url: string | null
}

export function EditProductButton({ product }: { product: Product }) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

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
        onClick={() => setIsOpen(true)}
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
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl"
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

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-price-${product.id}`}
                    className="text-sm font-medium text-foreground"
                  >
                    Prix unitaire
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
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor={`edit-stock-${product.id}`}
                    className="text-sm font-medium text-foreground"
                  >
                    Stock
                  </label>
                  <input
                    id={`edit-stock-${product.id}`}
                    name="stock"
                    type="number"
                    min="0"
                    defaultValue={product.stock}
                    required
                    className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
                  />
                </div>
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
