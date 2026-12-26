'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { products as seedProducts, type Product } from '@/lib/data'

type ProductsContextValue = {
  products: Product[]
  addProduct: (p: Omit<Product, 'id'>) => void
  updateProduct: (id: string, patch: Partial<Omit<Product, 'id'>>) => void
}

const ProductsContext = createContext<ProductsContextValue | null>(null)

export function ProductsProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(seedProducts)

  function addProduct(p: Omit<Product, 'id'>) {
    setProducts((prev) => [{ ...p, id: `p${Date.now()}` }, ...prev])
  }

  function updateProduct(id: string, patch: Partial<Omit<Product, 'id'>>) {
    setProducts((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  return (
    <ProductsContext.Provider value={{ products, addProduct, updateProduct }}>
      {children}
    </ProductsContext.Provider>
  )
}

export function useProducts() {
  const ctx = useContext(ProductsContext)
  if (!ctx) throw new Error('useProducts must be used within ProductsProvider')
  return ctx
}
