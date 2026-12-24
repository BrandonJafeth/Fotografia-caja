import { fmtCRC } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { fmtMenos, resultado } from "./dinero"
import { textoGasto } from "./estilos"

/**
 * Vendido − se gastó = ganancia, igual en toda la app. "Se gastó" es papel + gastos, para que
 * la resta dé a la vista. Angosto: tres renglones como en una libreta; ancho: tres columnas.
 */
export function CuentaCorta({ ventas, gastado, ganancia, className }: { ventas: number; gastado: number; ganancia: number; className?: string }) {
  const r = resultado(ganancia)
  return (
    <div className={cn("@container text-[0.95rem]", className)}>
      <dl className="grid gap-x-3 gap-y-1 @2xs:grid-cols-3">
        {[
          { titulo: "Vendido", valor: fmtCRC(ventas), color: "font-semibold text-foreground" },
          { titulo: "Se gastó", valor: fmtMenos(gastado), color: cn("font-semibold", textoGasto) },
          { titulo: r.palabra, valor: r.monto, color: cn("font-bold", r.color) },
        ].map((d) => (
          <div key={d.titulo} className="flex min-w-0 items-baseline justify-between gap-3 @2xs:block @2xs:last:text-right">
            <dt className="text-sm text-muted-foreground">{d.titulo}</dt>
            <dd className={cn("cifra whitespace-nowrap", d.color)}>{d.valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
