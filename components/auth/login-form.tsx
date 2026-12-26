'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  UserCog,
} from 'lucide-react'
import { loginAction } from '@/app/actions/auth'

type Role = 'admin' | 'caissier'

const roles = [
  {
    value: 'admin' as Role,
    label: 'Administrateur',
    desc: 'Tableau de bord, stocks & gestion',
    icon: ShieldCheck,
  },
  {
    value: 'caissier' as Role,
    label: 'Caissier',
    desc: 'Point de vente & encaissement',
    icon: UserCog,
  },
]

/**
 * Formulaire d'authentification tactile pour le portail de gestion Maison B.A.S.S.
 */
export function LoginForm() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [role, setRole] = useState<Role | null>('admin')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!role) {
      setError('Veuillez sélectionner un rôle.')
      return
    }

    setError('')

    startTransition(async () => {
      const result = await loginAction(email, password, role)

      if (!result.success) {
        setError(result.error as string)
      } else {
        const cleanEmail = email.trim()
        const username =
          result.userName ||
          (cleanEmail.includes('@')
            ? cleanEmail.split('@')[0]
            : role === 'admin'
              ? 'Administrateur'
              : 'Caissier')
        const formattedName = username.charAt(0).toUpperCase() + username.slice(1)

        localStorage.setItem('maison_bass_user_name', formattedName)
        localStorage.setItem(
          'maison_bass_user_role',
          role === 'admin' ? 'Administrateur' : 'Caissier'
        )

        router.refresh()
        router.push('/')
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {/* 1. SÉLECTION DU RÔLE EN PREMIER (STANDARD POS) */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-foreground">
          Profil de connexion
        </legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {roles.map(({ value, label, desc, icon: Icon }) => {
            const active = role === value
            return (
              <button
                key={value}
                type="button"
                onClick={() => setRole(value)}
                aria-pressed={active}
                className={`flex min-h-[76px] flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-primary bg-accent ring-2 ring-primary/20'
                    : 'border-border bg-background hover:border-primary/40'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon
                    className={`size-5 ${active ? 'text-primary' : 'text-muted-foreground'}`}
                    aria-hidden="true"
                  />
                  {active ? (
                    <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
                  ) : null}
                </div>
                <span className="text-sm font-semibold text-foreground">{label}</span>
                <span className="text-xs text-muted-foreground">{desc}</span>
              </button>
            )
          })}
        </div>
      </fieldset>

      {/* 2. CHAMP EMAIL */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium text-foreground">
          Adresse email
        </label>
        <div className="relative">
          <Mail
            className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={role === 'caissier' ? 'caisse@maisonbass.com' : 'admin@maisonbass.com'}
            className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
          />
        </div>
      </div>

      {/* 3. CHAMP MOT DE PASSE AVEC VISIBILITÉ */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium text-foreground">
          Mot de passe
        </label>
        <div className="relative">
          <Lock
            className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-11 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={
              showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
            }
            className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      {/* 4. GESTION DES ERREURS */}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* 5. BOUTON DE VALIDATION */}
      <button
        type="submit"
        disabled={isPending}
        className="mt-1 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 disabled:opacity-50"
      >
        {isPending ? 'Connexion en cours...' : 'Accéder à l’espace de gestion'}
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </form>
  )
}
