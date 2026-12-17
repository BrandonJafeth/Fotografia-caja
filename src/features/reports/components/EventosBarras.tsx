import { ChevronDown } from "lucide-react"
import type { FilaReporte } from "@/shared/types/database.types"
import { fmtCRC, fmtFecha } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"

/**
 * Cada evento en su fila, con barra horizontal (lo que se lee bien en el teléfono):
 * nombre completo, fecha y lugar siempre a la vista, para distinguir tres "Graduación".
 * Largo de la barra = lo vendido; verde = ganancia, naranja = papel y gastos.
 * El detalle (efectivo, SINPE, hojas sucias) se abre al tocar.
 */
export function EventosBarras({ filas }: { filas: FilaReporte[] }) {
  const max = Math.max(1, ...filas.map((f) => Math.max(f.ventas_total, f.gastos + f.costo_papel)))
  return (
    <section aria-labelledby="por-evento-titulo" data-tour="por-evento">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="por-evento-titulo" className="titular text-xl text-foreground">
          Por evento
        </h2>
        <p className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-exito" /> Ganancia
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-aviso" /> Papel y gastos
          </span>
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2.5">
        {filas.map((f) => {
          const costos = f.gastos + f.costo_papel
          const ganancia = Math.max(0, f.ganancia)
          const ancho = (n: number) => `${Math.max(0, (n / max) * 100)}%`
          return (
            <li key={f.evento_id} className="min-w-0 rounded-2xl border border-border bg-card">
              <details className="group">
                <summary className="cursor-pointer list-none px-4 pb-3 pt-3.5 [&::-webkit-details-marker]:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold leading-snug text-foreground">{f.evento}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <span className="first-letter:uppercase">{fmtFecha(f.fecha)}</span> · {f.lugar}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={cn("cifra font-bold", f.ganancia >= 0 ? "text-exito" : "text-destructive")}>{fmtCRC(f.ganancia)}</p>
                      <p className="text-xs text-muted-foreground">{f.ganancia >= 0 ? "ganancia" : "pérdida"}</p>
                    </div>
                  </div>
                  <div
                    role="img"
                    aria-label={`Vendió ${fmtCRC(f.ventas_total)}; papel y gastos ${fmtCRC(costos)}; ganancia ${fmtCRC(f.ganancia)}`}
                    className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <span className="h-full bg-exito" style={{ width: ancho(ganancia) }} />
                    <span className="h-full bg-aviso" style={{ width: ancho(costos) }} />
                  </div>
                  <p className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="min-w-0">
                      Vendió <span className="cifra font-semibold text-foreground">{fmtCRC(f.ventas_total)}</span> · {f.fotos} fotos
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5 font-semibold text-acento">
                      Detalle <ChevronDown className="size-3.5 transition group-open:rotate-180" />
                    </span>
                  </p>
                </summary>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-border px-4 py-3 text-sm">
                  <dt className="text-muted-foreground">Efectivo</dt>
                  <dd className="cifra text-right text-foreground">{fmtCRC(f.efectivo)}</dd>
                  <dt className="text-muted-foreground">SINPE</dt>
                  <dd className="cifra text-right text-foreground">{fmtCRC(f.sinpe)}</dd>
                  <dt className="text-muted-foreground">Papel ({f.papel_sucio} hojas sucias)</dt>
                  <dd className="cifra text-right text-foreground">− {fmtCRC(f.costo_papel)}</dd>
                  <dt className="text-muted-foreground">Gastos</dt>
                  <dd className="cifra text-right text-foreground">− {fmtCRC(f.gastos)}</dd>
                </dl>
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
