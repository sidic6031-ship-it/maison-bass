export type Currency = 'MRU' | 'FCFA'

// Prices are stored in MRU (Ouguiya). FCFA is derived for display.
const FCFA_PER_MRU = 15

export function formatPrice(amountMru: number, currency: Currency): string {
  const value = currency === 'MRU' ? amountMru : amountMru * FCFA_PER_MRU
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(value))} ${currency}`
}

export type Product = {
  id: string
  name: string
  category: string
  price: number
  stock: number
  image: string
}

export const products: Product[] = [
  {
    id: 'p1',
    name: 'Bazin Riche Homme',
    category: 'Bazin',
    price: 4500,
    stock: 24,
    image: '/products/bazin-homme.png',
  },
  {
    id: 'p2',
    name: 'Maillot Football',
    category: 'Maillots',
    price: 1200,
    stock: 3,
    image: '/products/maillot-foot.png',
  },
  {
    id: 'p3',
    name: 'Robe Wax Ankara',
    category: 'Robes',
    price: 3200,
    stock: 12,
    image: '/products/robe-wax.png',
  },
  {
    id: 'p4',
    name: 'T-shirt Coton Blanc',
    category: 'T-shirts',
    price: 650,
    stock: 58,
    image: '/products/tshirt-blanc.png',
  },
  {
    id: 'p5',
    name: 'Sneakers Bleu Marine',
    category: 'Chaussures',
    price: 5200,
    stock: 2,
    image: '/products/sneakers.png',
  },
  {
    id: 'p6',
    name: 'Casquette Marine',
    category: 'Accessoires',
    price: 800,
    stock: 0,
    image: '/products/casquette.png',
  },
]

export const categories = [
  'Tous',
  'Bazin',
  'Maillots',
  'Robes',
  'T-shirts',
  'Chaussures',
  'Accessoires',
]

export const LOW_STOCK_THRESHOLD = 5

export const salesLast7Days = [
  { day: 'Lun', ventes: 42000 },
  { day: 'Mar', ventes: 51500 },
  { day: 'Mer', ventes: 38000 },
  { day: 'Jeu', ventes: 62000 },
  { day: 'Ven', ventes: 74500 },
  { day: 'Sam', ventes: 98000 },
  { day: 'Dim', ventes: 56000 },
]

// Décomposition du bénéfice du jour (en MRU).
// Bénéfice net = Chiffre d'affaires brut − Prix d'achat − Frais de transport
export const profitBreakdown = {
  revenue: 98000, // Chiffre d'affaires brut
  purchaseCost: 52000, // Prix d'achat des marchandises vendues
  transportCost: 6500, // Frais de transport / logistique
}

export const contactInfo = {
  email: 'sidic6031@gmail.com',
  phoneMauritania: '+222 41 02 35 81',
  phoneMauritaniaHref: '+22241023581',
  phoneSenegal: '+221 78 717 32 64',
  phoneSenegalHref: '+221787173264',
}

export const topProducts = [
  { name: 'Bazin Riche Homme', category: 'Bazin', sold: 48, revenue: 216000 },
  { name: 'Robe Wax Ankara', category: 'Robes', sold: 37, revenue: 118400 },
  { name: 'Sneakers Bleu Marine', category: 'Chaussures', sold: 21, revenue: 109200 },
  { name: 'T-shirt Coton Blanc', category: 'T-shirts', sold: 64, revenue: 41600 },
  { name: 'Maillot Football', category: 'Maillots', sold: 29, revenue: 34800 },
]
