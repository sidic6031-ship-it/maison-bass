import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/caisse', '/stocks', '/clients', '/marketing', '/historique', '/parametres', '/alertes']

function isProtectedPath(path: string): boolean {
  if (path === '/') return true
  return PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  )
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname

  // 1. Force le HTTPS en production derrière un reverse proxy (hors localhost)
  if (process.env.NODE_ENV === 'production') {
    const proto = request.headers.get('x-forwarded-proto')
    const host =
      request.headers.get('x-forwarded-host') || request.headers.get('host') || ''
    const isLocalHost = host.startsWith('localhost') || host.startsWith('127.0.0.1')

    if (proto === 'http' && !isLocalHost) {
      const httpsUrl = new URL(request.url)
      httpsUrl.protocol = 'https:'
      if (host) {
        httpsUrl.host = host
        if (!host.includes(':')) httpsUrl.port = ''
      }
      return NextResponse.redirect(httpsUrl, 301)
    }
  }

  const userRole = request.cookies.get('session_role')?.value

  // 2. Protection des pages privées (Dashboard, Caisse, Stocks, Historique, Paramètres, Alertes)
  if (!userRole && isProtectedPath(path)) {
    return NextResponse.redirect(new URL('/connexion', request.url))
  }

  // 3. Redirection vers le tableau de bord si déjà connecté sur /connexion
  if (userRole && path === '/connexion') {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Les routes publiques (/accueil, /boutique, /mentions-legales, etc.)
  // et les URLs inconnues passent normalement (les inconnues affichent app/not-found.tsx en 404).
  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Protège toutes les routes SAUF :
     * - api (les routes API internes gèrent leur propre auth)
     * - _next/static, _next/image
     * - fichiers publics statiques (images, icônes, dossier products, manifest)
     */
    '/((?!api|_next/static|_next/image|products|favicon\\.ico|sitemap\\.xml|robots\\.txt|opengraph-image|twitter-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)',
  ],
}
