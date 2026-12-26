import type { Metadata } from 'next'
import { LegalShell } from '@/components/legal/legal-shell'
import { contactInfo } from '@/lib/data'

export const metadata: Metadata = {
  title: "Conditions Générales d'Utilisation",
  description:
    "Conditions générales d'utilisation et de commande en ligne pour la boutique Maison B.A.S.S.",
}

export default function CguPage() {
  return (
    <LegalShell
      badge="Conditions d'utilisation"
      title="Conditions Générales d'Utilisation (CGU)"
      updatedAt="Décembre 2026"
      sections={[
        {
          title: '1. Objet',
          body: [
            'Les présentes Conditions Générales régissent l’accès et l’utilisation de la vitrine en ligne Maison B.A.S.S. ainsi que la préparation des commandes passées vers notre service WhatsApp officiel.',
          ],
        },
        {
          title: '2. Produits, prix et devises',
          body: [
            'Les articles (bazin riche, maillots, mode wax, chaussures et accessoires) sont proposés dans la limite des stocks disponibles.',
            'Les tarifs affichés peuvent être consultés en Ouguiya (MRU) ou en Franc CFA (FCFA) à titre indicatif selon le sélecteur de devise choisi.',
          ],
        },
        {
          title: '3. Validation des commandes & livraison',
          body: [
            'L’envoi du panier vers WhatsApp initie une demande de commande confirmée avec notre équipe concernant les modalités de paiement (espèces, mobile money) et de remise ou livraison au Sénégal et en Mauritanie.',
          ],
        },
        {
          title: '4. Usage loyal et sécurité',
          body: [
            'Tout accès automatisé abusif, tentative d’intrusion ou utilisation frauduleuse des formulaires est interdit.',
            `Pour toute réclamation ou demande d’assistance : ${contactInfo.email} ou ${contactInfo.phoneSenegal}.`,
          ],
        },
      ]}
    />
  )
}
