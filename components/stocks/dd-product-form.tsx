'use client'

import { useState, useTransition } from 'react'
import { Plus, Package, DollarSign, AlignLeft, Hash, ImageIcon } from 'lucide-react'
import { addProductAction } from '@/app/actions/product'

export function AddProductForm() {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState('') // Nouvel état pour l'image

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess(false)

    startTransition(async () => {
      // On passe imageUrl à l'action
      const result = await addProductAction(name, price, stock, description, imageUrl)
      
      if (!result.success) {
        setError(result.error as string)
      } else {
        setSuccess(true)
        setName('')
        setPrice('')
        setStock('')
        setDescription('')
        setImageUrl('') // On vide le champ image
        setTimeout(() => setSuccess(false), 3000)
      }
    })
  }

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-card-foreground">Ajouter un produit</h2>
      
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          {/* Nom, Prix, Stock (inchangés) */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-sm font-medium">Nom de l'article</label>
            <div className="relative">
              <Package className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="T-shirt Nike" className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="price" className="text-sm font-medium">Prix unitaire (FCFA)</label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input id="price" type="number" min="0" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="15000" className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="stock" className="text-sm font-medium">Stock initial</label>
            <div className="relative">
              <Hash className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input id="stock" type="number" min="0" required value={stock} onChange={(e) => setStock(e.target.value)} placeholder="50" className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="description" className="text-sm font-medium">Description (Optionnel)</label>
            <div className="relative">
              <AlignLeft className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Couleur, taille..." className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
            </div>
          </div>

          {/* NOUVEAU : Champ pour l'URL de l'image */}
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="imageUrl" className="text-sm font-medium">Lien de l'image (URL - Optionnel)</label>
            <div className="relative">
              <ImageIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input id="imageUrl" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://exemple.com/image.jpg ou /images/montre.jpg" className="w-full rounded-md border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary" />
            </div>
            <p className="text-xs text-muted-foreground">Collez un lien internet, ou placez une image dans le dossier 'public' et tapez /nom-image.jpg</p>
          </div>
        </div>

        {error && <p className="text-sm font-medium text-destructive">{error}</p>}
        {success && <p className="text-sm font-medium text-emerald-500">Produit ajouté avec succès !</p>}

        <button type="submit" disabled={isPending} className="mt-2 flex w-full md:w-auto items-center justify-center self-end gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
          <Plus className="size-4" />
          {isPending ? "Ajout en cours..." : "Ajouter le produit"}
        </button>
      </form>
    </div>
  )
}