import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { useTheme } from "@/shared/components/theme-provider"
export interface FlowChartPoint {
  label: string
  income: number
  expenses: number
}

interface SalesChartProps {
  data: FlowChartPoint[]
  titulo: string
  isLoading?: boolean
}

const fmt = (v: number) =>
  new Intl.NumberFormat("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 }).format(v)

export function SalesChart({ data, titulo, isLoading }: SalesChartProps) {
  const { theme } = useTheme()
  const isDark = theme === "system"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : theme === "dark"

  const incomeColor  = isDark ? "#D8AD52" : "#8C6719"
  const expenseColor = isDark ? "#EC6F57" : "#B8321F"
  const gridColor    = isDark ? "rgba(242,236,223,0.07)" : "rgba(26,22,15,0.08)"
  const tickColor    = isDark ? "rgba(242,236,223,0.55)" : "rgba(26,22,15,0.55)"
  const tooltipBg    = isDark ? "rgba(27,24,19,0.97)" : "rgba(255,254,251,0.98)"
  const tooltipBorder = isDark ? "rgba(216,173,82,0.3)" : "rgba(140,103,25,0.25)"
  const tooltipText  = isDark ? "#F2ECDF" : "#1A160F"

  if (isLoading) {
    return (
      <Card className="h-[260px] animate-pulse rounded-2xl border border-border bg-card">
        <CardHeader className="py-3 px-4">
          <div className="h-4 w-28 rounded bg-accent" />
        </CardHeader>
        <CardContent className="m-4 h-[160px] rounded-xl bg-secondary" />
      </Card>
    )
  }

  const hasData = data.some(d => d.income > 0 || d.expenses > 0)

  return (
    <Card className="rounded-2xl border border-border bg-card overflow-hidden">
      <CardHeader className="px-4 py-3">
        <CardTitle className="text-sm font-semibold text-foreground">
          {titulo}
        </CardTitle>
        <div className="flex items-center gap-4 mt-1">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-block size-2.5 rounded-full" style={{ background: incomeColor }} />
            Ventas
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="inline-block size-2.5 rounded-full" style={{ background: expenseColor }} />
            Gastos y papel
          </span>
        </div>
      </CardHeader>

      <CardContent className="px-0 pb-3">
        {!hasData ? (
          <div className="flex h-[180px] items-center justify-center text-sm text-muted-foreground">
            Sin datos en este periodo
          </div>
        ) : (
          <div className="h-[200px] sm:h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                barCategoryGap="25%"
                barGap={2}
              >
                <CartesianGrid strokeDasharray="4 6" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: tickColor }}
                  dy={5}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: tickColor }}
                  tickFormatter={v => v >= 1000 ? `₡${(v / 1000).toFixed(0)}k` : `₡${v}`}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: `1px solid ${tooltipBorder}`,
                    backgroundColor: tooltipBg,
                    color: tooltipText,
                    fontSize: "12px",
                    padding: "8px 12px",
                  }}
                  labelStyle={{ color: tickColor, fontWeight: 600, marginBottom: 4 }}
                  formatter={(value, name) => [
                    fmt(Number(value ?? 0)),
                    name === "income" ? "Ventas" : "Gastos y papel",
                  ]}
                  cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }}
                />
                <Bar
                  dataKey="income"
                  fill={incomeColor}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="expenses"
                  fill={expenseColor}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
