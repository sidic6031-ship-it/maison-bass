'use client'

import { Plus, Ruler, X } from 'lucide-react'
import { type ProductVariant } from '@/lib/catalog'

const PRESET_APPAREL: ProductVariant[] = [
  { label: 'S', stock: 2 },
  { label: 'M', stock: 4 },
  { label: 'L', stock: 4 },
  { label: 'XL', stock: 2 },
]

const PRESET_SHOES: ProductVariant[] = [
  { label: '40', stock: 2 },
  { label: '41', stock: 2 },
  { label: '42', stock: 2 },
  { label: '43', stock: 2 },
  { label: '44', stock: 2 },
]

/**
 * Éditeur réutilisable de variantes (tailles / pointures / coloris) avec calcul du stock total.
 */
export function VariantEditor({
  variants,
  onChange,
}: {
  variants: ProductVariant[]
  onChange: (next: ProductVariant[]) => void
}) {
  const totalVariantStock = variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0)

  function addEmptyVariant() {
    const existing = new Set(variants.map((v) => v.label.toLowerCase()))
    let candidate = 'Taille'
    let idx = 1
    while (existing.has(candidate.toLowerCase())) {
      idx += 1
      candidate = `Var ${idx}`
    }
    onChange([...variants, { label: candidate, stock: 1 }])
  }

  function applyPreset(preset: ProductVariant[]) {
    const merged = [...variants]
    const seen = new Set(merged.map((v) => v.label.toLowerCase()))
    for (const p of preset) {
      if (!seen.has(p.label.toLowerCase())) {
        merged.push({ ...p })
        seen.add(p.label.toLowerCase())
      }
    }
    onChange(merged)
  }

  function updateRow(index: number, patch: Partial<ProductVariant>) {
    onChange(
      variants.map((item, idx) =>
        idx === index
          ? {
              label: patch.label !== undefined ? patch.label : item.label,
              stock:
                patch.stock !== undefined
                  ? Math.max(0, Math.floor(Number(patch.stock) || 0))
                  : item.stock,
            }
          : item
      )
    )
  }

  function removeRow(index: number) {
    onChange(variants.filter((_, idx) => idx !== index))
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/35 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Ruler className="size-3.5 text-primary" aria-hidden="true" />
          Variantes (tailles / pointures)
          {variants.length > 0 ? (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
              Total : {totalVariantStock}
            </span>
          ) : null}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset(PRESET_APPAREL)}
            className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            + S / M / L / XL
          </button>
          <button
            type="button"
            onClick={() => applyPreset(PRESET_SHOES)}
            className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
          >
            + 40 à 44
          </button>
          <button
            type="button"
            onClick={addEmptyVariant}
            className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/20"
          >
            <Plus className="size-3" aria-hidden="true" />
            Ajouter
          </button>
        </div>
      </div>

      {variants.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Aucune variante définie (article à stock global unique). Utilisez les raccourcis ci-dessus si cet article existe en plusieurs tailles ou pointures.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {variants.map((v, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 rounded-lg border border-border bg-background p-1.5"
            >
              <input
                type="text"
                value={v.label}
                onChange={(e) => updateRow(idx, { label: e.target.value })}
                placeholder="Ex: L, 42, Bleu"
                aria-label="Nom de la variante"
                className="min-w-0 flex-1 bg-transparent px-2 text-xs font-semibold text-foreground outline-none"
                required
              />
              <input
                type="number"
                min="0"
                value={v.stock}
                onChange={(e) => updateRow(idx, { stock: Number(e.target.value) })}
                aria-label={`Stock pour ${v.label}`}
                className="w-16 rounded-md border border-input bg-muted/40 px-2 py-1 text-right text-xs font-semibold text-foreground outline-none focus:border-primary tabular-nums"
              />
              <button
                type="button"
                onClick={() => removeRow(idx)}
                aria-label={`Supprimer variante ${v.label}`}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
