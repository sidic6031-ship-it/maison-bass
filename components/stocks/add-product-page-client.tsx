'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { ArrowLeft, Upload, Package, DollarSign, Layers, Tag } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  PRODUCT_CATEGORIES,
  resolveStockWithVariants,
  type ProductVariant,
} from '@/lib/catalog'
import { VariantEditor } from '@/components/stocks/variant-editor'

export function AddProductPageClient({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter()

  const [formData, setFormData] = useState({
    name: '',
    category: PRODUCT_CATEGORIES[0] as string,
    description: '',
    price: '',
    purchasePrice: '',
    stock: '',
    image: '',
  })

  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const hasVariants = variants.length > 0
  const effectiveStock = hasVariants
    ? String(resolveStockWithVariants(0, variants))
    : formData.stock

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))

    if (name === 'image') {
      setImagePreview(value)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMsg('')

    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          category: formData.category,
          description: formData.description || formData.category,
          price: parseFloat(formData.price) || 0,
          purchasePrice:
            isAdmin && formData.purchasePrice.trim() !== ''
              ? parseFloat(formData.purchasePrice)
              : null,
          stock: hasVariants
            ? resolveStockWithVariants(0, variants)
            : parseInt(formData.stock, 10) || 0,
          variants,
          image_url: formData.image || '',
        }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Erreur lors de la sauvegarde du produit')
      }

      router.refresh()
      router.push('/stocks')
    } catch (error: any) {
      console.error('Erreur :', error)
      setErrorMsg(error?.message || "Une erreur s'est produite lors de l'enregistrement.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="container mx-auto max-w-2xl space-y-6 p-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.push('/stocks')}>
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ajouter un article</h1>
          <p className="text-sm text-muted-foreground">
            Renseignez la catégorie, le coût, les variantes et le stock initial.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Détails du produit</CardTitle>
          <CardDescription>
            Tous les champs marqués d&apos;une étoile (*) sont obligatoires.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="name" className="flex items-center gap-2 text-sm font-medium">
                <Tag className="size-4 text-muted-foreground" />
                Nom de l&apos;article *
              </label>
              <Input
                id="name"
                name="name"
                placeholder="ex: Bazin Riche Royal"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="category" className="flex items-center gap-2 text-sm font-medium">
                  <Layers className="size-4 text-muted-foreground" />
                  Catégorie *
                </label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
                  required
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="description" className="text-sm font-medium">
                  Description courte
                </label>
                <Input
                  id="description"
                  name="description"
                  placeholder="ex: Coupe atelier, tissu Getzner"
                  value={formData.description}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <label htmlFor="price" className="flex items-center gap-2 text-sm font-medium">
                  <DollarSign className="size-4 text-muted-foreground" />
                  Prix de vente *
                </label>
                <Input
                  id="price"
                  name="price"
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="4500"
                  value={formData.price}
                  onChange={handleChange}
                  required
                />
              </div>

              {isAdmin ? (
                <div className="space-y-2">
                  <label htmlFor="purchasePrice" className="flex items-center gap-2 text-sm font-medium">
                    <DollarSign className="size-4 text-muted-foreground" />
                    Prix d&apos;achat (Admin)
                  </label>
                  <Input
                    id="purchasePrice"
                    name="purchasePrice"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="2800"
                    value={formData.purchasePrice}
                    onChange={handleChange}
                  />
                </div>
              ) : null}

              <div className="space-y-2">
                <label htmlFor="stock" className="flex items-center gap-2 text-sm font-medium">
                  <Package className="size-4 text-muted-foreground" />
                  Stock initial *
                </label>
                <Input
                  id="stock"
                  name="stock"
                  type="number"
                  min="0"
                  readOnly={hasVariants}
                  placeholder="10"
                  value={effectiveStock}
                  onChange={handleChange}
                  required={!hasVariants}
                />
              </div>
            </div>

            <VariantEditor variants={variants} onChange={setVariants} />

            <div className="space-y-2">
              <label htmlFor="image" className="flex items-center gap-2 text-sm font-medium">
                <Upload className="size-4 text-muted-foreground" />
                Lien de l&apos;image (URL)
              </label>
              <Input
                id="image"
                name="image"
                placeholder="/products/bazin-homme.png ou https://..."
                value={formData.image}
                onChange={handleChange}
              />
            </div>

            {imagePreview ? (
              <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
                <div className="relative size-16 overflow-hidden rounded-md border bg-background">
                  <Image
                    src={imagePreview}
                    alt="Aperçu"
                    fill
                    className="object-cover"
                    onError={() => setImagePreview(null)}
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  Aperçu visuel de l&apos;image saisie.
                </div>
              </div>
            ) : null}

            {errorMsg ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {errorMsg}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-3 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push('/stocks')}
                disabled={isSubmitting}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enregistrement...' : "Enregistrer l'article"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
