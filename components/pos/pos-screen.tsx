'use client'

import { useMemo, useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { Search, Plus, Minus, Trash2, MessageCircle, User, ShoppingCart, X } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useCurrency } from '@/components/currency-context'
import { products as initialProducts, categories, formatPrice } from '@/lib/data'

type CartLine = { id: string; qty: number }

interface Product {
  id: string | number
  name: string
  category: string
  price: number
  stock: number
  image?: string
}

// --- Base de données clients (À remplacer par tes données réelles plus tard) ---
const mockClients = [
  { id: 'c1', name: 'Boubou', phone: '+222 41 02 35 81', city: 'Mauritanie' },
  { id: 'c2', name: 'Sidi', phone: '+221 78 717 32 64', city: 'Sénégal' },
  { id: 'c3', name: 'Soumail', phone: '+221 77 000 00 00', city: 'Dakar' },
]

const WHATSAPP_NUMBERS = ['221787173264', '22241023581']

export function PosScreen() {
  const { currency } = useCurrency()
  
  const [localProducts, setLocalProducts] = useState<Product[]>(initialProducts)
  const [cart, setCart] = useState<CartLine[]>([])
  const [isCartLoaded, setIsCartLoaded] = useState(false)
  
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Tous')

  // --- Nouveaux états pour la recherche de client ---
  const [clientQuery, setClientQuery] = useState('')
  const [selectedClient, setSelectedClient] = useState<any | null>(null)
  const [showClientDropdown, setShowClientDropdown] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const savedProducts = localStorage.getItem('maison_bass_products')
    if (savedProducts) {
      try {
        const parsedProducts = JSON.parse(savedProducts)
        if (Array.isArray(parsedProducts) && parsedProducts.length > 0) {
          setLocalProducts(parsedProducts)
        }
      } catch (e) {
        console.error("Erreur de chargement des produits", e)
      }
    }

    const savedCart = localStorage.getItem('maison_bass_pos_cart')
    if (savedCart) {
      try {
        const parsedCart = JSON.parse(savedCart)
        if (Array.isArray(parsedCart)) {
          setCart(parsedCart)
        }
      } catch (e) {
        console.error("Erreur de chargement du panier", e)
      }
    }
    
    setIsCartLoaded(true)
  }, [])

  useEffect(() => {
    if (isCartLoaded) {
      localStorage.setItem('maison_bass_pos_cart', JSON.stringify(cart))
    }
  }, [cart, isCartLoaded])

  // Fermer le dropdown client si on clique ailleurs
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowClientDropdown(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const filtered = useMemo(
    () =>
      localProducts.filter((p) => {
        const matchCat = activeCategory === 'Tous' || p.category === activeCategory
        const matchQuery = p.name.toLowerCase().includes(query.toLowerCase())
        return matchCat && matchQuery
      }),
    [query, activeCategory, localProducts],
  )

  // Filtrage intelligent des clients (par nom, numéro ou ville)
  const filteredClients = useMemo(() => {
    if (!clientQuery) return mockClients
    const lowerQ = clientQuery.toLowerCase()
    return mockClients.filter(c => 
      c.name.toLowerCase().includes(lowerQ) || 
      c.phone.includes(lowerQ) ||
      c.city.toLowerCase().includes(lowerQ)
    )
  }, [clientQuery])

  const addToCart = (id: string | number) => {
    const product = localProducts.find((p) => String(p.id) === String(id))
    if (!product || product.stock <= 0) return

    setCart((prev) => {
      const found = prev.find((l) => String(l.id) === String(id))
      if (found) {
        if (found.qty >= product.stock) return prev
        return prev.map((l) => (String(l.id) === String(id) ? { ...l, qty: l.qty + 1 } : l))
      }
      return [...prev, { id: String(id), qty: 1 }]
    })
  }

  const updateQty = (id: string, delta: number) => {
    const product = localProducts.find((p) => String(p.id) === String(id))
    if (!product) return

    setCart((prev) =>
      prev
        .map((l) => {
          if (String(l.id) === String(id)) {
            const newQty = l.qty + delta
            if (newQty > product.stock) return l
            return { ...l, qty: newQty }
          }
          return l
        })
        .filter((l) => l.qty > 0),
    )
  }

  const removeLine = (id: string) => setCart((prev) => prev.filter((l) => String(l.id) !== String(id)))

  const lines = cart
    .map((line) => {
      const product = localProducts.find((p) => String(p.id) === String(line.id))
      return product ? { ...line, product } : null
    })
    .filter(Boolean) as (CartLine & { product: Product })[]

  const total = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0)
  const totalItems = lines.reduce((sum, l) => sum + l.qty, 0)

  const sendReceipt = () => {
    if (total === 0) return

    const saleItems = lines.map(({ qty, product }) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
      quantity: qty,
    }))

    const clientInfoToSave = selectedClient ? selectedClient : (clientQuery ? { name: clientQuery } : null)

    const existingSales = JSON.parse(localStorage.getItem('maison_bass_sales') || '[]')
    const newSale = {
      id: Date.now(),
      date: new Date().toISOString(),
      items: saleItems,
      total: total,
      client: clientInfoToSave // On sauvegarde le client dans l'historique
    }
    existingSales.push(newSale)
    localStorage.setItem('maison_bass_sales', JSON.stringify(existingSales))

    const updatedProducts = localProducts.map((p) => {
      const cartItem = cart.find((c) => String(c.id) === String(p.id))
      if (cartItem) {
        return { ...p, stock: Math.max(0, p.stock - cartItem.qty) }
      }
      return p
    })
    
    setLocalProducts(updatedProducts)
    localStorage.setItem('maison_bass_products', JSON.stringify(updatedProducts))

    setCart([])
    setSelectedClient(null)
    setClientQuery('')
    localStorage.removeItem('maison_bass_pos_cart')

    const dateStr = new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    const itemsText = lines
      .map(
        ({ qty, product }) =>
          `• ${product.name} x${qty} — ${formatPrice(product.price * qty, currency)}`,
      )
      .join('\n')
      
    // Construction de l'entête client pour WhatsApp
    const clientHeader = selectedClient 
      ? `👤 Client: ${selectedClient.name} (${selectedClient.phone})`
      : (clientQuery ? `👤 Client: ${clientQuery}` : '👤 Client: Passager')

    const message = [
      '*Maison B.A.S.S - Reçu*',
      dateStr,
      clientHeader,
      '',
      itemsText,
      '',
      `*Total : ${formatPrice(total, currency)}*`,
      '',
      'Merci pour votre achat !',
    ].join('\n')
    
    const encoded = encodeURIComponent(message)
    WHATSAPP_NUMBERS.forEach((num) => {
      window.open(`https://wa.me/${num}?text=${encoded}`, '_blank', 'noopener,noreferrer')
    })
  }

  return (
    <div className="relative pb-20 lg:pb-0">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_minmax(320px,35%)]">
        
        {/* --- 1. CATALOGUE --- */}
        <div className="flex flex-col gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder="Rechercher un article…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-2">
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

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {filtered.map((product) => {
              const soldOut = product.stock === 0
              return (
                <button
                  key={product.id}
                  onClick={() => addToCart(product.id)}
                  disabled={soldOut}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:border-primary/40 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="relative aspect-square bg-muted">
                    <Image
                      src={product.image || '/placeholder.svg'}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 50vw, 200px"
                      className="object-cover"
                    />
                    {soldOut ? (
                      <span className="absolute left-2 top-2 rounded-md bg-destructive px-2 py-0.5 text-xs font-medium text-white">
                        Rupture
                      </span>
                    ) : (
                      <span className="absolute right-2 top-2 rounded-md bg-secondary/80 px-2 py-0.5 text-xs font-medium text-foreground backdrop-blur-sm">
                        Stock: {product.stock}
                      </span>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                    <p className="mt-1 text-sm font-semibold text-primary">
                      {formatPrice(product.price, currency)}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* --- 2. PANIER --- */}
        <div id="panier-section" className="scroll-mt-24">
          <Card className="flex h-fit flex-col border-border p-5 lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)]">
            <h2 className="text-lg font-semibold text-foreground">Panier</h2>

            {/* BARRE DE RECHERCHE CLIENT INTELLIGENTE */}
            <div className="relative mt-4" ref={dropdownRef}>
              <User className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input 
                placeholder="Client (Nom, N°, Ville)..." 
                className="pl-9 pr-9" 
                value={selectedClient ? selectedClient.name : clientQuery}
                onChange={(e) => {
                  setClientQuery(e.target.value)
                  setSelectedClient(null)
                  setShowClientDropdown(true)
                }}
                onFocus={() => setShowClientDropdown(true)}
              />
              
              {/* Bouton pour effacer le client sélectionné */}
              {(selectedClient || clientQuery) && (
                <button 
                  onClick={() => { setSelectedClient(null); setClientQuery(''); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}

              {/* Menu déroulant des résultats */}
              {showClientDropdown && !selectedClient && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-md shadow-lg z-50 max-h-48 overflow-y-auto">
                  {filteredClients.length > 0 ? (
                    filteredClients.map(client => (
                      <div 
                        key={client.id} 
                        className="px-4 py-2 hover:bg-accent cursor-pointer flex flex-col gap-0.5 border-b border-border/50 last:border-0"
                        onClick={() => {
                          setSelectedClient(client)
                          setShowClientDropdown(false)
                          setClientQuery('')
                        }}
                      >
                        <span className="text-sm font-medium text-foreground">{client.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {client.phone} • {client.city}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="px-4 py-3 text-sm text-muted-foreground text-center">
                      Aucun client trouvé.<br/>
                      <span className="text-primary italic mt-1 block">
                        Il sera enregistré comme "{clientQuery}"
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {lines.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Aucun article sélectionné
                </p>
              ) : (
                lines.map(({ id, qty, product }) => (
                  <div key={id} className="flex items-center gap-3 rounded-lg border border-border p-2">
                    <Image
                      src={product.image || '/placeholder.svg'}
                      alt={product.name}
                      width={48}
                      height={48}
                      className="size-12 shrink-0 rounded-md object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatPrice(product.price, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateQty(id, -1)}
                        className="flex size-7 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-accent"
                      >
                        <Minus className="size-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center text-sm font-medium tabular-nums">{qty}</span>
                      <button
                        onClick={() => updateQty(id, 1)}
                        className="flex size-7 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-accent"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        onClick={() => removeLine(id)}
                        className="ml-1 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total</span>
                <span className="text-2xl font-semibold tracking-tight text-foreground">
                  {formatPrice(total, currency)}
                </span>
              </div>
              <Button
                onClick={sendReceipt}
                className="mt-4 h-12 w-full gap-2 text-sm font-semibold"
                disabled={total === 0}
              >
                <MessageCircle className="size-5" aria-hidden="true" />
                Valider &amp; Envoyer
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* --- 3. BOUTON FLOTTANT MOBILE --- */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
          <Button 
            className="h-14 w-full gap-3 rounded-full shadow-lg" 
            onClick={() => {
              document.getElementById('panier-section')?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            <ShoppingCart className="size-5" />
            <span className="flex-1 text-left font-semibold">
              Voir le panier ({totalItems})
            </span>
            <span className="font-bold">
              {formatPrice(total, currency)}
            </span>
          </Button>
        </div>
      )}
    </div>
  )
}