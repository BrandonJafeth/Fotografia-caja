import { ChevronDown } from "lucide-react"
import type { FilaReporte } from "@/shared/types/database.types"
import { fmtCRC, fmtFecha } from "@/shared/lib/formato"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { cn } from "@/shared/utils"
import { DetalleEvento } from "./DetalleEvento"

/**
 * Cada evento en su fila, con barra horizontal (lo que se lee bien en el teléfono):
 * nombre completo, fecha y lugar siempre a la vista, para distinguir tres "Graduación".
 * Largo de la barra = lo vendido; verde = ganancia, naranja = papel y gastos.
 * Al tocar se abre el evento por dentro: ventas, corte de papel y gastos.
 */
export function EventosBarras({ filas, abierto, onAbrir }: { filas: FilaReporte[]; abierto: string | null; onAbrir: (eventoId: string | null) => void }) {
  const max = Math.max(1, ...filas.map((f) => Math.max(f.ventas_total, f.gastos + f.costo_papel)))
  const lista = useDeAPoco(filas, filas[0]?.lugar_id, 20)
  // el abierto siempre se ve (al volver de Ventas puede estar más abajo de la primera tanda)
  const fuera = filas.slice(lista.visibles.length).find((f) => f.evento_id === abierto)
  const visibles = fuera ? [...lista.visibles, fuera] : lista.visibles
  return (
    <section aria-labelledby="por-evento-titulo" data-tour="por-evento">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="por-evento-titulo" className="titular text-xl text-foreground">
          Evento por evento
        </h2>
        <p className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-exito" /> Ganancia
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-aviso" /> Papel y gastos
          </span>
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2.5">
        {visibles.map((f) => {
          const costos = f.gastos + f.costo_papel
          const ganancia = Math.max(0, f.ganancia)
          const ancho = (n: number) => `${Math.max(0, (n / max) * 100)}%`
          const esAbierto = f.evento_id === abierto
          return (
            <li key={f.evento_id} className="min-w-0 rounded-2xl border border-border bg-card">
              <div>
                <button
                  type="button"
                  aria-expanded={esAbierto}
                  onClick={() => onAbrir(esAbierto ? null : f.evento_id)}
                  className="block w-full px-4 pb-3 pt-3.5 text-left"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block break-words font-semibold leading-snug text-foreground">{f.evento}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        <span className="first-letter:uppercase">{fmtFecha(f.fecha)}</span> · {f.lugar}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={cn("cifra block font-bold", f.ganancia >= 0 ? "text-exito" : "text-destructive")}>{fmtCRC(f.ganancia)}</span>
                      <span className="block text-sm text-muted-foreground">{f.ganancia >= 0 ? "ganancia" : "pérdida"}</span>
                    </span>
                  </span>
                  <span
                    role="img"
                    aria-label={`Vendió ${fmtCRC(f.ventas_total)}; papel y gastos ${fmtCRC(costos)}; ganancia ${fmtCRC(f.ganancia)}`}
                    className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <span className="h-full bg-exito" style={{ width: ancho(ganancia) }} />
                    <span className="h-full bg-aviso" style={{ width: ancho(costos) }} />
                  </span>
                  <span className="mt-1.5 flex items-center justify-between gap-2 text-sm text-muted-foreground">
                    <span className="min-w-0">
                      Vendió <span className="cifra font-semibold text-foreground">{fmtCRC(f.ventas_total)}</span> · {f.fotos} fotos
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5 font-semibold text-acento">
                      {esAbierto ? "Cerrar" : "Ver todo"} <ChevronDown className={cn("size-4 transition", esAbierto && "rotate-180")} />
                    </span>
                  </span>
                </button>
                {esAbierto && <DetalleEvento fila={f} />}
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-2.5">
        <VerMas quedan={filas.length - visibles.length} paso={20} onClick={lista.verMas} />
      </div>
    </section>
  )
}
