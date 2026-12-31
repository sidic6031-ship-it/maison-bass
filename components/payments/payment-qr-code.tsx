'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/**
 * Génère un QR Code scannable localement en PNG/DataURL sans appel réseau externe.
 */
export function PaymentQrCode({
  value,
  size = 196,
  label,
}: {
  value: string
  size?: number
  label?: string
}) {
  const [dataUrl, setDataUrl] = useState<string>('')

  useEffect(() => {
    let cancelled = false
    if (!value) return

    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setDataUrl('')
      })

    return () => {
      cancelled = true
    }
  }, [value, size])

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-2xl border border-border bg-white text-xs text-slate-400"
      >
        QR Code...
      </div>
    )
  }

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-2xl border border-border bg-white p-3 shadow-xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt={label || 'QR Code de paiement'}
        width={size}
        height={size}
        className="rounded-lg"
      />
      {label ? (
        <span className="text-[11px] font-medium text-slate-600">{label}</span>
      ) : null}
    </div>
  )
}
