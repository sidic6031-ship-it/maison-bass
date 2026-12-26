'use client'

import { useRouter } from 'next/navigation'
import { logoutAction } from '@/app/actions/auth'
import { LogOut } from 'lucide-react'

export function LogoutButton() {
  const router = useRouter()

  async function handleLogout() {
    // 1. On appelle le serveur pour détruire le cookie
    await logoutAction()
    
    // 2. On rafraîchit le routeur pour vider le cache de Next.js
    router.refresh()
    
    // 3. On redirige vers la page de connexion
    router.push('/connexion')
  }

  return (
    <button
      onClick={handleLogout}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
    >
      <LogOut className="size-4" />
      Se déconnecter
    </button>
  )
}