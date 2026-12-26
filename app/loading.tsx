import { AppShell } from '@/components/app-shell'

export default function Loading() {
  return (
    <AppShell title="Tableau de bord" subtitle="Chargement des données...">
      <div className="flex h-[60vh] w-full items-center justify-center">
        {/* Un petit texte ou une icône qui tourne (spinner) */}
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          <p>Récupération des statistiques...</p>
        </div>
      </div>
    </AppShell>
  )
}