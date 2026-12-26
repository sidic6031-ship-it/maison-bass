'use client'

import { useState, useEffect, type ReactNode } from 'react'
import { AppSidebar } from '@/components/app-sidebar'
import { CurrencySwitcher } from '@/components/currency-context'
import { ThemeToggle } from '@/components/theme-provider'
import { Menu, X } from 'lucide-react'

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}) {
  // État pour gérer l'ouverture du menu sur mobile
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // États pour stocker le nom et le rôle dynamiques de l'utilisateur connecté
  const [userName, setUserName] = useState('Utilisateur')
  const [userRole, setUserRole] = useState('Gérant')

  useEffect(() => {
    const savedName = localStorage.getItem('maison_bass_user_name')
    const savedRole = localStorage.getItem('maison_bass_user_role')

    if (savedName) setUserName(savedName)
    if (savedRole) setUserRole(savedRole)
  }, [])

  // Calcul dynamique des initiales (ex: "Jean Dupont" -> "JD", "Awa" -> "A")
  const getInitials = (name: string) => {
    if (!name) return 'U'
    const parts = name.trim().split(' ')
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const userInitials = getInitials(userName)

  return (
    <div className="flex min-h-screen bg-background">
        
        {/* --- 1. OVERLAY MOBILE --- */}
        {isMobileMenuOpen && (
          <div 
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* --- 2. CONTENEUR DE LA SIDEBAR --- */}
        <div 
          className={`
            fixed inset-y-0 left-0 z-50 flex transform transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 print:hidden
            ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
          `}
        >
          <AppSidebar />
          
          <button 
            onClick={() => setIsMobileMenuOpen(false)}
            className="absolute right-4 top-4 rounded-md bg-background/50 p-2 text-foreground lg:hidden hover:bg-accent"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* --- 3. CONTENU PRINCIPAL --- */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          
          <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 border-b border-border bg-background/80 px-4 py-3 lg:px-6 lg:py-4 backdrop-blur print:hidden">
            
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setIsMobileMenuOpen(true)}
                className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="text-sm text-muted-foreground">{subtitle}</p>
                ) : null}
              </div>
            </div>

            {/* Actions et Profil Dynamique */}
            <div className="flex items-center gap-2 lg:gap-3">
              {actions}
              <ThemeToggle />
              <CurrencySwitcher />
              <div className="flex items-center gap-3 border-l border-border pl-2 lg:pl-4">
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-medium leading-tight text-foreground">{userName}</p>
                  <p className="text-xs text-muted-foreground">{userRole}</p>
                </div>
                <div className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {userInitials}
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 lg:p-6 print:overflow-visible print:p-0">{children}</main>
        
        </div>
      </div>
  )
}