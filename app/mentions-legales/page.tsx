import type { Metadata } from 'next'
import { LegalShell } from '@/components/legal/legal-shell'
import { contactInfo } from '@/lib/data'

export const metadata: Metadata = {
  title: 'Mentions légales',
  description:
    'Informations légales, éditeur et coordonnées officielles de la boutique Maison B.A.S.S. au Sénégal et en Mauritanie.',
}

export default function MentionsLegalesPage() {
  return (
    <LegalShell
      badge="Informations légales"
      title="Mentions légales"
      updatedAt="Décembre 2026"
      sections={[
        {
          title: '1. Éditeur du site',
          body: [
            'Le présent site et sa boutique en ligne sont édités par Maison B.A.S.S. (Mode, Bazin Riche & Sport), exerçant au Sénégal et en Mauritanie.',
            `Email de contact : ${contactInfo.email}`,
            `Téléphone Sénégal : ${contactInfo.phoneSenegal} • Téléphone Mauritanie : ${contactInfo.phoneMauritania}`,
          ],
        },
        {
          title: '2. Hébergement et infrastructure',
          body: [
            'Le site est hébergé en HTTPS par Vercel Inc. (440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — https://vercel.com).',
            'Les données applicatives et catalogues sont stockés sur une base de données PostgreSQL managée (Prisma Postgres, région Europe Paris / cdg1) avec chiffrement TLS.',
          ],
        },
        {
          title: '3. Propriété intellectuelle',
          body: [
            'L’ensemble des éléments graphiques, visuels produits, logos (MBS / Maison B.A.S.S.), textes et mises en page présentés sur ce site sont protégés par les lois en vigueur sur la propriété intellectuelle.',
            'Toute reproduction, diffusion ou réutilisation sans autorisation écrite préalable est interdite.',
          ],
        },
        {
          title: '4. Responsabilité',
          body: [
            'Maison B.A.S.S. s’efforce de maintenir des informations exactes et des niveaux de stock à jour en temps réel. En cas d’indisponibilité exceptionnelle après commande, le client est immédiatement informé via WhatsApp ou téléphone.',
          ],
        },
      ]}
    />
  )
}
