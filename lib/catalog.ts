import type { Prisma } from '@prisma/client'

export const PRODUCT_CATEGORIES = [
  'Bazin',
  'Maillots',
  'Robes',
  'T-shirts',
  'Chaussures',
  'Accessoires',
  'Mode',
] as const

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]

export interface ProductVariant {
  label: string
  stock: number
}

export interface TailoringMeasurements {
  shoulders?: string
  chest?: string
  waist?: string
  length?: string
  sleeve?: string
  styleNote?: string
}

/**
 * Convertit un tableau de variantes en valeur compatible Prisma Json.
 */
export function toVariantsJson(variants: ProductVariant[]): Prisma.InputJsonValue {
  return variants.map((v) => ({ label: v.label, stock: v.stock })) as Prisma.InputJsonValue
}

const CATEGORY_RULES: Array<{ category: ProductCategory; keywords: string[] }> = [
  { category: 'Bazin', keywords: ['bazin', 'boubou', 'getzner', 'dentelle', 'brodé'] },
  { category: 'Maillots', keywords: ['maillot', 'foot', 'sport', 'jersey', 'équipe'] },
  { category: 'Robes', keywords: ['robe', 'wax', 'ankara', 'jupe', 'abaya'] },
  { category: 'T-shirts', keywords: ['t-shirt', 'tshirt', 'polo', 'chemise', 'tee'] },
  { category: 'Chaussures', keywords: ['chaussure', 'sneaker', 'basket', 'sandale', 'pointure', 'mocassin'] },
  { category: 'Accessoires', keywords: ['casquette', 'sac', 'ceinture', 'bonnet', 'écharpe', 'montre'] },
]

/**
 * Déduit automatiquement une catégorie lorsqu'un ancien article a la catégorie générique "Mode".
 */
export function inferCategory(name: string, description: string | null, explicitCategory?: string | null): string {
  const cleanExplicit = (explicitCategory ?? '').trim()
  if (cleanExplicit && cleanExplicit !== 'Mode') {
    return cleanExplicit
  }
  const haystack = `${name} ${description ?? ''}`.toLowerCase()
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return rule.category
    }
  }
  return cleanExplicit || 'Mode'
}

/**
 * Normalise le champ JSON variants en tableau typé et trié.
 */
export function parseVariants(raw: unknown): ProductVariant[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []

  const seen = new Set<string>()
  const normalized: ProductVariant[] = []
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue
    const label = String((entry as { label?: unknown }).label ?? '').trim()
    const stock = Math.max(0, Math.floor(Number((entry as { stock?: unknown }).stock ?? 0)))
    if (!label || Number.isNaN(stock) || seen.has(label.toLowerCase())) continue
    seen.add(label.toLowerCase())
    normalized.push({ label, stock })
  }
  return normalized
}

export function parseBundleProductIds(raw: unknown): string[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  return Array.from(
    new Set(list.map((id) => String(id).trim()).filter(Boolean))
  )
}

export function parseMeasurements(raw: unknown): TailoringMeasurements | null {
  let obj: unknown = raw
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!obj || typeof obj !== 'object') return null
  const rec = obj as Record<string, unknown>
  const out: TailoringMeasurements = {}
  const keys: Array<keyof TailoringMeasurements> = [
    'shoulders',
    'chest',
    'waist',
    'length',
    'sleeve',
    'styleNote',
  ]
  for (const k of keys) {
    const val = rec[k]
    if (typeof val === 'string' && val.trim()) {
      out[k] = val.trim()
    }
  }
  return Object.keys(out).length > 0 ? out : null
}

/**
 * Normalise un numéro de téléphone (chiffres + indicatif) pour l'indexation CRM sans doublons.
 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  return digits
}

/**
 * Calcule le stock total à partir des variantes si présentes, sinon garde le stock saisi.
 */
export function resolveStockWithVariants(fallbackStock: number, variants: ProductVariant[]): number {
  if (variants.length > 0) {
    return variants.reduce((sum, v) => sum + Math.max(0, Math.floor(v.stock)), 0)
  }
  return Math.max(0, Math.floor(Number(fallbackStock) || 0))
}

/**
 * Applique une variation de stock (-qty ou +qty) sur une variante donnée, si le produit en possède.
 */
export function applyVariantDelta(
  variants: ProductVariant[],
  variantLabel: string | undefined | null,
  delta: number,
  productName: string
): ProductVariant[] {
  if (variants.length === 0) return []

  const cleanLabel = (variantLabel ?? '').trim()
  let targetIndex = cleanLabel
    ? variants.findIndex((v) => v.label.toLowerCase() === cleanLabel.toLowerCase())
    : -1

  if (targetIndex === -1 && !cleanLabel) {
    if (delta < 0) {
      targetIndex = variants.findIndex((v) => v.stock >= Math.abs(delta))
    } else {
      targetIndex = 0
    }
  }

  if (targetIndex === -1) {
    throw new Error(`Variante "${cleanLabel}" introuvable pour ${productName}.`)
  }

  const target = variants[targetIndex]
  const nextStock = target.stock + delta
  if (nextStock < 0) {
    throw new Error(
      `Stock insuffisant pour ${productName} (${target.label} : ${target.stock} disponible(s)).`
    )
  }

  return variants.map((v, idx) => (idx === targetIndex ? { ...v, stock: nextStock } : v))
}

export const PAYMENT_METHOD_OPTIONS = [
  'Espèces',
  'Wave',
  'Orange Money',
  'Bankily',
  'Carte',
  'WhatsApp',
] as const

export const BRANCH_OPTIONS = ['Dakar', 'Nouakchott'] as const
export type BranchName = (typeof BRANCH_OPTIONS)[number]

/**
 * Normalise une ville / chaîne en boutique ("Dakar" ou "Nouakchott").
 */
export function resolveBranchFromCity(city?: string | null): BranchName {
  const c = (city || '').toLowerCase()
  if (c.includes('nouakchott') || c.includes('mauritanie')) return 'Nouakchott'
  return 'Dakar'
}

/**
 * Répartit proportionnellement un stock global vers Dakar / Nouakchott lorsque les compteurs par boutique sont vides.
 */
export function splitBranchStock(
  totalStock: number,
  stockDakar: number,
  stockNouakchott: number
): { dakar: number; nouakchott: number } {
  const safeTotal = Math.max(0, Math.floor(totalStock))
  const safeD = Math.max(0, Math.floor(stockDakar))
  const safeN = Math.max(0, Math.floor(stockNouakchott))
  if (safeD + safeN > 0) {
    return { dakar: safeD, nouakchott: safeN }
  }
  if (safeTotal === 0) return { dakar: 0, nouakchott: 0 }
  const dakar = Math.ceil(safeTotal * 0.6)
  return { dakar, nouakchott: safeTotal - dakar }
}

/**
 * Génère un code promo / parrainage propre à partir d'un prénom ou numéro.
 */
export function buildReferralCode(nameOrPhone: string): string {
  const letters = nameOrPhone
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 4)
  const suffix = Math.random().toString(36).toUpperCase().slice(2, 5)
  return `MBS-${letters || 'VIP'}${suffix}`
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'DELIVERED' | 'CANCELLED'
