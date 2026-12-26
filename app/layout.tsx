import type { Metadata, Viewport } from 'next'
import './globals.css'

import { CookieBannerAndAnalytics } from '@/components/cookie-banner'
import { CurrencyProvider } from '@/components/currency-context'
import { ThemeProvider } from '@/components/theme-provider'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://maisonbass.com'

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var pref = localStorage.getItem('maison_bass_theme');
    var isDark = pref === 'dark' || (pref !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(isDark ? 'dark' : 'light');
    root.style.colorScheme = isDark ? 'dark' : 'light';
  } catch (e) {}
})();
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          <CurrencyProvider>
            {children}
            <CookieBannerAndAnalytics />
          </CurrencyProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Maison B.A.S.S. — Bazin Riche, Maillots & Mode Africaine',
    template: '%s | Maison B.A.S.S.',
  },
  description:
    'Boutique Maison B.A.S.S. : bazin riche d’exception, maillots de sport, robes wax et mode contemporaine au Sénégal et en Mauritanie.',
  keywords: [
    'Maison BASS',
    'Bazin riche',
    'Mode africaine',
    'Maillots de sport',
    'Dakar',
    'Nouakchott',
    'Sénégal',
    'Mauritanie',
  ],
  authors: [{ name: 'Maison B.A.S.S.' }],
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: SITE_URL,
    siteName: 'Maison B.A.S.S.',
    title: 'Maison B.A.S.S. — Bazin Riche, Maillots & Mode Africaine',
    description:
      'L’élégance du bazin riche, des maillots de sport et du prêt-à-porter entre le Sénégal et la Mauritanie.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Maison B.A.S.S. — Bazin Riche, Maillots & Mode Africaine',
    description:
      'Boutique en ligne Maison B.A.S.S. : bazin riche, maillots et mode au Sénégal et en Mauritanie.',
  },
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
    shortcut: '/favicon.ico',
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: '#26304a',
}
