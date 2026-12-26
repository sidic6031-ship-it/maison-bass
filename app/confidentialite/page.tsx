import type { Metadata } from 'next'
import { LegalShell } from '@/components/legal/legal-shell'
import { contactInfo } from '@/lib/data'

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    'Politique de confidentialité, gestion des cookies et protection des données personnelles sur Maison B.A.S.S.',
}

export default function ConfidentialitePage() {
  return (
    <LegalShell
      badge="Données & Cookies"
      title="Politique de confidentialité"
      updatedAt="Décembre 2026"
      sections={[
        {
          title: '1. Données collectées',
          body: [
            'Lors de votre navigation sur la boutique ou lors d’une commande WhatsApp, seules les informations strictement nécessaires au traitement de votre demande sont utilisées : nom, numéro WhatsApp ou téléphone et ville de livraison.',
            'Les comptes d’administration et de caisse utilisent des mots de passe hachés (bcrypt) et un cookie de session sécurisé HttpOnly.',
          ],
        },
        {
          title: '2. Cookies et stockage local',
          body: [
            'Des traceurs essentiels (stockage local et cookies techniques) assurent le fonctionnement du panier d’achat, du choix de devise (MRU / FCFA), du thème Jour / Nuit et de la session gérant.',
            'Les statistiques de fréquentation (Vercel Analytics) ne sont activées qu’avec votre consentement explicite via le bandeau cookies.',
          ],
        },
        {
          title: '3. Utilisation et partage',
          body: [
            'Vos coordonnées ne sont jamais vendues ni cédées à des tiers. Elles servent exclusivement à confirmer vos commandes, organiser la livraison au Sénégal ou en Mauritanie et animer le Club WhatsApp si vous l’avez rejoint volontairement.',
          ],
        },
        {
          title: '4. Vos droits',
          body: [
            `Vous disposez d’un droit d’accès, de rectification et de suppression de vos données. Pour toute demande, écrivez-nous à ${contactInfo.email}.`,
          ],
        },
      ]}
    />
  )
}
