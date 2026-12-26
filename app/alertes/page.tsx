// app/alertes/page.tsx
"use client"

import { useState } from "react"
import { AlertCircle, ArrowDownToLine, Search } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ProductRowActions } from "@/components/inventory/ProductRowActions"

const initialLowStockProducts = [
  { id: 1, name: "Câble RJ45 Cat 6", stock: 2, threshold: 15, status: "Critique" },
  { id: 2, name: "Clavier Sans Fil", stock: 4, threshold: 10, status: "Attention" },
  { id: 3, name: "Écran 27 pouces", stock: 1, threshold: 5, status: "Critique" },
]

export default function LowStockAlertsPage() {
  const [products, setProducts] = useState(initialLowStockProducts)
  const [searchTerm, setSearchTerm] = useState("")

  // Modifier la quantité et ajuster automatiquement le statut
  const handleUpdateStock = (id: number, newStock: number) => {
    setProducts((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newStatus = newStock <= 2 ? "Critique" : "Attention"
          return { ...item, stock: newStock, status: newStatus }
        }
        return item
      })
    )
  }

  // Supprimer un produit de la liste
  const handleDeleteProduct = (id: number) => {
    setProducts((prev) => prev.filter((item) => item.id !== id))
  }

  // Filtrer les produits selon la recherche
  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Alertes d'inventaire</h1>
          <p className="text-muted-foreground">Surveillance des produits nécessitant un réapprovisionnement.</p>
        </div>
      </div>

      <Card className="border-red-100 dark:border-red-900/50">
        <CardHeader className="bg-red-50/50 dark:bg-red-900/10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-red-600 dark:text-red-500">
              <AlertCircle className="h-5 w-5" />
              Stocks réduits
            </CardTitle>
            <CardDescription>
              {filteredProducts.length} produit(s) affiché(s) sous le seuil de sécurité.
            </CardDescription>
          </div>

          {/* Recherche rapide */}
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          {filteredProducts.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              Aucun produit ne correspond à votre recherche.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produit</TableHead>
                  <TableHead>Stock Actuel</TableHead>
                  <TableHead>Seuil d'alerte</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell className="font-bold flex items-center gap-1 text-red-600">
                      <ArrowDownToLine className="h-4 w-4" />
                      {product.stock}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{product.threshold}</TableCell>
                    <TableCell>
                      <Badge variant={product.status === "Critique" ? "destructive" : "secondary"}>
                        {product.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <ProductRowActions
                        product={product}
                        onUpdateStock={handleUpdateStock}
                        onDelete={handleDeleteProduct}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}