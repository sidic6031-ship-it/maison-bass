import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://maisonbass.com'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/accueil', '/boutique', '/mentions-legales', '/confidentialite', '/cgu'],
        disallow: ['/caisse', '/stocks', '/historique', '/parametres', '/connexion', '/api/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
