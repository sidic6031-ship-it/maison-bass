'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useEffect } from 'react'
import Image from 'next/image'
import { Search, AlertTriangle, Plus, Pencil, Trash2, Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { useCurrency } from '@/components/currency-context'
import { categories, formatPrice, LOW_STOCK_THRESHOLD } from '@/lib/data'

interface Product {
  id: string
  name: string
  description: string | null 
  price: number
  stock: number
  image_url: string | null
}

function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <Badge variant="destructive">Rupture</Badge>
  if (stock <= LOW_STOCK_THRESHOLD)
    return (
      <Badge className="border-transparent bg-accent text-accent-foreground">Stock faible</Badge>
    )
  return (
    <Badge variant="outline" className="text-muted-foreground">
      En stock
    </Badge>
  )
}

export function InventoryScreen() {
  const { currency } = useCurrency()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Tous')

  const [products, setProducts] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [editForm, setEditForm] = useState({
    name: '',
    category: '',
    price: 0,
    stock: 0,
  })

  // Charger les produits depuis l'API
  const loadProducts = async () => {
    try {
      const response = await fetch('/api/products', { cache: 'no-store' }) // Empêche le cache du navigateur
      if (!response.ok) throw new Error('Erreur lors du chargement des produits')
      
      const data = await response.json()
      setProducts(data)
    } catch (error) {
      console.error("Impossible de charger les produits:", error)
    } finally {
      setIsLoading(false)
    }
  }

  // Chargement initial + rechargement automatique si l'utilisateur revient sur la page
  useEffect(() => {
    loadProducts()

    // Écouteur : si l'utilisateur change de page/onglet et revient sur l'inventaire, on recharge les stocks frais
    const handleFocus = () => {
      loadProducts()
    }
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [])

  // Action : Supprimer un produit
  const handleDelete = async (id: string) => {
    if (!confirm('Es-tu sûr de vouloir supprimer cet article ?')) return

    const previousProducts = [...products]
    setProducts(products.filter((p) => p.id !== id))

    try {
      const response = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
      })
      if (!response.ok) throw new Error('Échec de la suppression')
    } catch (error) {
      console.error(error)
      setProducts(previousProducts)
      alert('Erreur lors de la suppression du produit.')
    }
  }

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product)
    setEditForm({
      name: product.name,
      category: product.description || '',
      price: product.price,
      stock: product.stock,
    })
  }

  const handleSaveEdit = async () => {
    if (!editingProduct) return

    const updatedData = {
      name: editForm.name,
      description: editForm.category,
      price: Number(editForm.price),
      stock: Number(editForm.stock),
    }

    const previousProducts = [...products]
    setProducts(
      products.map((p) =>
        p.id === editingProduct.id ? { ...p, ...updatedData } : p
      )
    )
    setEditingProduct(null)

    try {
      const response = await fetch(`/api/products/${editingProduct.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedData),
      })

      if (!response.ok) throw new Error('Échec de la mise à jour')
    } catch (error) {
      console.error(error)
      setProducts(previousProducts)
      alert('Erreur lors de la modification du produit.')
    }
  }

  const filtered = useMemo(
    () =>
      products.filter((p: Product) => {
        const matchCat = activeCategory === 'Tous' || p.description === activeCategory
        const matchQuery = p.name.toLowerCase().includes(query.toLowerCase())
        return matchCat && matchQuery
      }),
    [products, query, activeCategory]
  )

  const lowStock = products.filter((p: Product) => p.stock <= LOW_STOCK_THRESHOLD)

  return (
    <div className="flex flex-col gap-6">
      {lowStock.length > 0 && !isLoading && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-foreground">
              {lowStock.length} article{lowStock.length > 1 ? 's' : ''} à réapprovisionner
            </p>
            <p className="text-sm text-muted-foreground">
              {lowStock.map((p: Product) => p.name).join(', ')}
            </p>
          </div>
        </div>
      )}

      <Card className="border-border">
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative sm:max-w-xs sm:flex-1">
              <Search
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder="Rechercher un article…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button onClick={() => router.push('/stocks/ajouter')} className="gap-2">
              <Plus className="size-4" aria-hidden="true" />
              Ajouter un article
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                  activeCategory === cat
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="size-8 animate-spin mb-4" />
                <p>Chargement de l'inventaire...</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Article</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead className="text-right">Prix unitaire</TableHead>
                    <TableHead className="text-right">Quantité</TableHead>
                    <TableHead className="text-right">Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        Aucun article trouvé.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((p: Product) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Image
                              src={p.image_url || '/placeholder.svg'}
                              alt={p.name}
                              width={40}
                              height={40}
                              className="size-10 rounded-md object-cover"
                            />
                            <span className="font-medium text-foreground">{p.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{p.description || 'Non classé'}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatPrice(p.price, currency)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{p.stock}</TableCell>
                        <TableCell className="text-right">
                          <StockBadge stock={p.stock} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenEdit(p)}
                              title="Modifier l'article"
                            >
                              <Pencil className="size-4 text-muted-foreground hover:text-foreground" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(p.id)}
                              title="Supprimer l'article"
                            >
                              <Trash2 className="size-4 text-destructive hover:text-destructive/80" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal de modification */}
      <Dialog open={!!editingProduct} onOpenChange={() => setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Modifier l'article</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <label htmlFor="edit-name" className="text-sm font-medium text-foreground">
                Nom de l'article
              </label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="edit-category" className="text-sm font-medium text-foreground">
                Catégorie
              </label>
              <select
                id="edit-category"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {categories.filter((c) => c !== 'Tous').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="edit-price" className="text-sm font-medium text-foreground">
                Prix unitaire
              </label>
              <Input
                id="edit-price"
                type="number"
                value={editForm.price}
                onChange={(e) => setEditForm({ ...editForm, price: Number(e.target.value) })}
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="edit-stock" className="text-sm font-medium text-foreground">
                Quantité en stock
              </label>
              <Input
                id="edit-stock"
                type="number"
                value={editForm.stock}
                onChange={(e) => setEditForm({ ...editForm, stock: Number(e.target.value) })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingProduct(null)}>
              Annuler
            </Button>
            <Button onClick={handleSaveEdit}>Enregistrer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}