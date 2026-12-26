'use client'

import { useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteProductAction } from '@/app/actions/product'

export function DeleteProductButton({ id }: { id: string }) {
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    // Petite sécurité pour éviter les clics par erreur
    if (window.confirm("Voulez-vous vraiment supprimer ce produit ? Cette action est irréversible.")) {
      startTransition(async () => {
        await deleteProductAction(id)
      })
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={isPending}
      className="rounded-md p-2 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
      title="Supprimer le produit"
    >
      <Trash2 className="size-4" />
    </button>
  )
}