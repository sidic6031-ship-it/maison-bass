import { ImageResponse } from 'next/og'

export const alt = 'Maison B.A.S.S. — Bazin Riche, Maillots & Mode Africaine'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: 'linear-gradient(135deg, #1b243b 0%, #26304a 55%, #111827 100%)',
          color: '#f8fafc',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '18px',
                backgroundColor: '#3b82f6',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                fontWeight: 700,
                letterSpacing: '0.08em',
              }}
            >
              MBS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '28px', fontWeight: 700 }}>Maison B.A.S.S.</span>
              <span style={{ fontSize: '16px', color: '#94a3b8', letterSpacing: '0.18em' }}>
                MODE &amp; SPORT
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '10px 22px',
              borderRadius: '9999px',
              border: '1px solid rgba(252, 211, 77, 0.35)',
              backgroundColor: 'rgba(252, 211, 77, 0.12)',
              color: '#fcd34d',
              fontSize: '18px',
              fontWeight: 600,
            }}
          >
            Sénégal • Mauritanie
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '940px' }}>
          <div style={{ fontSize: '56px', fontWeight: 700, lineHeight: 1.12 }}>
            L&apos;allure du Bazin Riche, l&apos;énergie du Sport &amp; de la Mode.
          </div>
          <div style={{ fontSize: '26px', color: '#cbd5e1', lineHeight: 1.4 }}>
            Bazin riche sélectionné, maillots tendance, prêt-à-porter wax &amp; commande directe
            sur WhatsApp.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(148, 163, 184, 0.25)',
            paddingTop: '24px',
            fontSize: '20px',
            color: '#94a3b8',
          }}
        >
          <span>Dakar ↔ Nouakchott</span>
          <span style={{ color: '#ffffff', fontWeight: 600 }}>MRU • FCFA</span>
        </div>
      </div>
    ),
    size
  )
}
