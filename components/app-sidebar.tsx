'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation' // Ajout de useRouter
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Settings,
  LogOut,
  History,
  Users,
  Megaphone,
} from 'lucide-react'
import { logoutAction } from '@/app/actions/auth' // Import de ton action de déconnexion

const navItems = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/caisse', label: 'Caisse', icon: ShoppingCart },
  { href: '/stocks', label: 'Inventaire', icon: Package },
  { href: '/clients', label: 'Clients & Crédits', icon: Users },
  { href: '/marketing', label: 'Marketing & Relances', icon: Megaphone },
  { href: '/historique', label: 'Historique', icon: History },
]

export function AppSidebar() {
  const pathname = usePathname()
  const router = useRouter() // Permet de gérer la redirection

  // La fonction qui gère la vraie déconnexion
  async function handleLogout() {
    await logoutAction() // 1. On détruit le cookie sur le serveur
    router.refresh() // 2. On rafraîchit pour vider le cache Next.js
    router.push('/connexion') // 3. On renvoie vers la page de connexion
  }

  return (
    <aside className="hidden w-64 shrink-0 flex-col bg-sidebar px-4 py-6 text-sidebar-foreground md:flex">
      <div className="flex items-center gap-3 px-2">
        <div className="flex size-10 items-center justify-center rounded-xl bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
          MBS
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">Maison Bass</p>
          <p className="text-xs text-sidebar-foreground/70">Mode &amp; Sport</p>
        </div>
      </div>

      <nav className="mt-10 flex flex-1 flex-col gap-1" aria-label="Navigation principale">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                  : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }`}
            >
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="flex flex-col gap-1 border-t border-sidebar-border pt-4">
        <Link href="/parametres" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
          <Settings className="size-5" aria-hidden="true" />
          Paramètres
        </Link>
        
        {/* On a remplacé le <Link> par un <button> qui appelle handleLogout */}
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground text-left"
        >
          <LogOut className="size-5" aria-hidden="true" />
          Déconnexion
        </button>
      </div>
    </aside>
  )
}