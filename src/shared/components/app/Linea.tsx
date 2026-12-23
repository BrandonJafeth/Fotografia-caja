import { cn } from "@/shared/utils"

/** Una línea de la cuenta, como en una libreta: Vendido / − Papel / − Gastos. */
export function Linea({ signo, titulo, detalle, valor, color }: { signo?: string; titulo: string; detalle?: string; valor: string; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <p className="min-w-0 text-foreground">
        {signo && <span className="mr-1.5 inline-block w-3 text-muted-foreground">{signo}</span>}
        {titulo}
        {detalle && <span className="ml-1.5 text-sm text-muted-foreground">{detalle}</span>}
      </p>
      <p className={cn("cifra shrink-0 font-semibold", color ?? "text-foreground")}>{valor}</p>
    </div>
  )
}
