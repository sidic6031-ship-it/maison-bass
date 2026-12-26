'use client'

import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { CheckCircle2, MessageCircle } from 'lucide-react'

const WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/JjftUrvVqn6Gyv3lkeW1H2?s=cl&p=i&mlu=4&ilr=4'

/**
 * Formulaire d'inscription au cercle privé WhatsApp de Maison B.A.S.S.
 * Protégé contre le spam via champ piège (honeypot) et validation anti-rafale.
 */
export function ClubForm() {
  const [submitted, setSubmitted] = useState(false)
  const [name, setName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [formError, setFormError] = useState('')
  const [openedAt] = useState(() => Date.now())

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')

    // Protection anti-spam : champ piège rempli ou soumission instantanée par un robot
    if (honeypot.trim() !== '' || Date.now() - openedAt < 800) {
      setSubmitted(true)
      return
    }

    const digits = whatsapp.replace(/\D/g, '')
    if (whatsapp.trim() && digits.length < 8) {
      setFormError('Veuillez entrer un numéro WhatsApp valide (ex: +221 78 ...).')
      return
    }

    setSubmitted(true)
    window.open(WHATSAPP_GROUP_URL, '_blank', 'noopener,noreferrer')
  }

  return (
    <Card className="border-border/90 bg-card shadow-md">
      <CardContent className="p-6 sm:p-8">
        <div className="mb-6">
          <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
            Accès Privé • Gratuit
          </span>
          <h3 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
            Rejoindre le Club WhatsApp
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Recevez nos nouveaux arrivages de bazin riche, maillots de saison et ventes privées
            avant l&apos;ouverture publique.
          </p>
        </div>

        {submitted ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl bg-accent p-4 text-sm font-medium text-primary"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>
              Bienvenue {name.trim() || 'chez Maison B.A.S.S.'} ! Le groupe WhatsApp s&apos;ouvre
              dans un nouvel onglet.{' '}
              <a
                href={WHATSAPP_GROUP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
              >
                Ouvrir manuellement
              </a>
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Champ piège anti-spam invisible pour les humains */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="club-website">Site web</label>
              <input
                id="club-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="club-name" className="text-sm font-medium text-foreground">
                Nom complet
              </label>
              <input
                id="club-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Awa Diop / Sidi"
                className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="club-whatsapp" className="text-sm font-medium text-foreground">
                Numéro WhatsApp
              </label>
              <input
                id="club-whatsapp"
                type="tel"
                maxLength={24}
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+221 78 ... ou +222 41 ..."
                className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
              />
            </div>

            {formError ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {formError}
              </p>
            ) : null}

            <button
              type="submit"
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Entrer dans le Club WhatsApp
            </button>
            <p className="text-center text-xs text-muted-foreground">
              Redirection immédiate vers la communauté officielle Maison B.A.S.S.
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
