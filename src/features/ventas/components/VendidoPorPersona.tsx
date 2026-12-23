import { panelClass } from "@/shared/components/app/estilos"
import { fmtCRC } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { porVendedor, type VentaVista } from "../unirVentas"

/** Cuánto vendió cada quien en el turno. Con una sola persona no dice nada nuevo: ya sale en cada venta. */
export function VendidoPorPersona({ ventas, nombre }: { ventas: VentaVista[]; nombre: (id: string | null) => string }) {
  const filas = porVendedor(ventas)
  if (filas.length < 2) return null
  return (
    <section aria-labelledby="quien-vendio" data-tour="quien-vendio">
      <h2 id="quien-vendio" className="mb-2 font-semibold text-foreground">
        Quién vendió
      </h2>
      <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
        {filas.map((f) => (
          <li key={f.cajero_id ?? "nadie"} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="break-words font-semibold text-foreground">{nombre(f.cajero_id)}</p>
              <p className="text-xs text-muted-foreground">
                {f.ventas} {f.ventas === 1 ? "venta" : "ventas"} · {f.fotos} {f.fotos === 1 ? "foto" : "fotos"}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="cifra font-semibold text-foreground">{fmtCRC(f.total)}</p>
              <p className="text-xs text-muted-foreground">
                Efectivo <span className="cifra">{fmtCRC(f.efectivo)}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
