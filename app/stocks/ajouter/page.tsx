'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { ArrowLeft, Upload, Package, DollarSign, Layers, Tag } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { categories } from '@/lib/data'

export default function AddProductPage() {
    const router = useRouter()
    const availableCategories = categories.filter((c) => c !== 'Tous')

    const [formData, setFormData] = useState({
        name: '',
        category: availableCategories[0] || '',
        price: '',
        stock: '',
        image: '',
    })

    const [imagePreview, setImagePreview] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false) // Nouvel état pour le chargement

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target
        setFormData((prev) => ({ ...prev, [name]: value }))

        if (name === 'image') {
            setImagePreview(value)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsSubmitting(true)

        try {
            // Requête vers notre nouvelle API au lieu du localStorage
            const response = await fetch('/api/products', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    name: formData.name,
                    description: formData.category, // On sauvegarde la catégorie dans la description
                    price: parseFloat(formData.price) || 0,
                    stock: parseInt(formData.stock, 10) || 0,
                    image_url: formData.image || '',
                }),
            })

            if (!response.ok) {
                throw new Error('Erreur lors de la sauvegarde du produit')
            }

            router.refresh()
            router.push('/stocks')
            
        } catch (error) {
            console.error('Erreur :', error)
            alert("Une erreur s'est produite lors de l'enregistrement de l'article.")
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <div className="container mx-auto max-w-2xl p-6 space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => router.push('/stocks')}>
                    <ArrowLeft className="size-4" />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Ajouter un article</h1>
                    <p className="text-sm text-muted-foreground">
                        Renseignez les informations du nouveau produit à intégrer au stock.
                    </p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Détails du produit</CardTitle>
                    <CardDescription>
                        Tous les champs marqués d'une étoile (*) sont obligatoires.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Nom de l'article */}
                        <div className="space-y-2">
                            <label htmlFor="name" className="text-sm font-medium flex items-center gap-2">
                                <Tag className="size-4 text-muted-foreground" />
                                Nom de l'article *
                            </label>
                            <Input
                                id="name"
                                name="name"
                                placeholder="ex: Chemise Bazin Riche"
                                value={formData.name}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* Catégorie & Prix */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label htmlFor="category" className="text-sm font-medium flex items-center gap-2">
                                    <Layers className="size-4 text-muted-foreground" />
                                    Catégorie *
                                </label>
                                <select
                                    id="category"
                                    name="category"
                                    value={formData.category}
                                    onChange={handleChange}
                                    className="w-full h-10 px-3 py-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                                    required
                                >
                                    {availableCategories.map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="price" className="text-sm font-medium flex items-center gap-2">
                                    <DollarSign className="size-4 text-muted-foreground" />
                                    Prix unitaire *
                                </label>
                                <Input
                                    id="price"
                                    name="price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    placeholder="0.00"
                                    value={formData.price}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        {/* Quantité initiale */}
                        <div className="space-y-2">
                            <label htmlFor="stock" className="text-sm font-medium flex items-center gap-2">
                                <Package className="size-4 text-muted-foreground" />
                                Quantité initiale en stock *
                            </label>
                            <Input
                                id="stock"
                                name="stock"
                                type="number"
                                min="0"
                                placeholder="10"
                                value={formData.stock}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        {/* URL ou Image */}
                        <div className="space-y-2">
                            <label htmlFor="image" className="text-sm font-medium flex items-center gap-2">
                                <Upload className="size-4 text-muted-foreground" />
                                Lien de l'image (URL)
                            </label>
                            <Input
                                id="image"
                                name="image"
                                placeholder="https://images.unsplash.com/..."
                                value={formData.image}
                                onChange={handleChange}
                            />
                            <p className="text-xs text-muted-foreground">
                                Laissez vide pour appliquer un visuel temporaire par défaut.
                            </p>
                        </div>

                        {/* Aperçu rapide de l'image */}
                        {imagePreview && (
                            <div className="flex items-center gap-4 p-3 border rounded-lg bg-muted/30">
                                <div className="relative size-16 rounded-md overflow-hidden border bg-background">
                                    <Image
                                        src={imagePreview}
                                        alt="Aperçu"
                                        fill
                                        className="object-cover"
                                        onError={() => setImagePreview(null)}
                                    />
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    Aperçu visuel de l'image saisie.
                                </div>
                            </div>
                        )}

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-3 pt-4 border-t">
                            <Button type="button" variant="outline" onClick={() => router.push('/stocks')} disabled={isSubmitting}>
                                Annuler
                            </Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? "Enregistrement..." : "Enregistrer l'article"}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    )
}