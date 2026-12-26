'use client'

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { useCurrency } from '@/components/currency-context'
import { formatPrice } from '@/lib/data'

export interface SalesDay {
  day: string
  ventes: number
}

interface SalesChartProps {
  data: SalesDay[]
  subtitle: string
}

const chartConfig = {
  ventes: {
    label: 'Ventes',
    color: 'var(--chart-1)',
  },
} satisfies ChartConfig

/**
 * Graphique d'évolution du chiffre d'affaires alimenté par les ventes filtrées.
 */
export function SalesChart({ data, subtitle }: SalesChartProps) {
  const { currency } = useCurrency()
  const totalPeriod = data.reduce((sum, item) => sum + item.ventes, 0)
  const hasSales = totalPeriod > 0

  return (
    <Card className="h-full border-border">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="text-base">Évolution des ventes</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Total affiché</p>
          <p className="text-sm font-semibold text-foreground tabular-nums">
            {formatPrice(totalPeriod, currency)}
          </p>
        </div>
      </CardHeader>
      <CardContent>
        {!hasSales ? (
          <div className="flex h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/25 text-center">
            <p className="text-sm font-medium text-foreground">
              Aucune vente enregistrée sur cette période
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Sélectionnez une autre plage temporelle ou enregistrez une vente en caisse.
            </p>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[280px] w-full">
            <AreaChart data={data} margin={{ left: 4, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="fillVentes" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-ventes)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--color-ventes)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                className="text-xs"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)}
                className="text-xs"
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(value) => formatPrice(Number(value), currency)}
                  />
                }
              />
              <Area
                dataKey="ventes"
                type="monotone"
                stroke="var(--color-ventes)"
                strokeWidth={2.5}
                fill="url(#fillVentes)"
                dot={{ r: 3, fill: 'var(--color-ventes)' }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
