import { DatabaseZap } from 'lucide-react'

/**
 * Bandeau d'avertissement affiché uniquement si le serveur MySQL ne répond pas.
 */
export function DbOfflineBanner() {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200"
    >
      <DatabaseZap className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden="true" />
      <div>
        <p className="font-semibold">Base de données MySQL hors ligne</p>
        <p className="mt-0.5 text-xs opacity-90">
          Impossible de joindre <code className="font-mono">localhost:3307</code>. Démarrez Docker
          Desktop (ou le conteneur <code className="font-mono">maison_bass_db</code>) puis
          rafraîchissez la page.
        </p>
      </div>
    </div>
  )
}
