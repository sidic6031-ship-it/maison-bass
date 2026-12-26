'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Currency } from '@/lib/data'

type CurrencyContextValue = {
  currency: Currency
  setCurrency: (c: Currency) => void
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null)

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<Currency>('MRU')
  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider')
  return ctx
}

export function CurrencySwitcher() {
  const { currency, setCurrency } = useCurrency()
  const options: Currency[] = ['MRU', 'FCFA']
  return (
    <div
      role="radiogroup"
      aria-label="Sélecteur de devise"
      className="flex items-center rounded-lg border border-border bg-muted p-0.5"
    >
      {options.map((opt) => (
        <button
          key={opt}
          role="radio"
          aria-checked={currency === opt}
          onClick={() => setCurrency(opt)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            currency === opt
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}
