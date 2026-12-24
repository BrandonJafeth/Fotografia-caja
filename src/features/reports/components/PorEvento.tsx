import { ChevronDown } from "lucide-react"
import type { FilaReporte } from "@/shared/types/database.types"
import { fmtFecha } from "@/shared/lib/formato"
import { CuentaCorta } from "@/shared/components/app/Cuenta"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { cn } from "@/shared/utils"
import { cuantos } from "../utils/textoReporte"
import { DetalleEvento } from "./DetalleEvento"

/**
 * Cada evento con su cuenta: nombre completo, fecha y lugar siempre a la vista, para distinguir
 * tres "Graduación". Al tocar se abre por dentro: ventas, corte de papel y gastos.
 */
export function PorEvento({ filas, abierto, onAbrir }: { filas: FilaReporte[]; abierto: string | null; onAbrir: (eventoId: string | null) => void }) {
  const lista = useDeAPoco(filas, filas[0]?.lugar_id, 20)
  // el abierto siempre se ve (al volver de Ventas puede estar más abajo de la primera tanda)
  const fuera = filas.slice(lista.visibles.length).find((f) => f.evento_id === abierto)
  const visibles = fuera ? [...lista.visibles, fuera] : lista.visibles
  return (
    <section aria-labelledby="por-evento-titulo" data-tour="por-evento">
      <h2 id="por-evento-titulo" className="titular mb-2 text-xl text-foreground">
        Evento por evento
      </h2>
      <ul className="grid grid-cols-1 gap-2.5">
        {visibles.map((f) => {
          const esAbierto = f.evento_id === abierto
          return (
            <li key={f.evento_id} className="min-w-0 rounded-2xl border border-border bg-card">
              <button
                type="button"
                aria-expanded={esAbierto}
                onClick={() => onAbrir(esAbierto ? null : f.evento_id)}
                className="block w-full rounded-2xl px-4 py-3.5 text-left transition hover:bg-accent"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block break-words text-[1.05rem] font-semibold leading-snug text-foreground">{f.evento}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      <span className="inline-block first-letter:uppercase">{fmtFecha(f.fecha)}</span>
                      {f.lugar !== f.evento && ` · ${f.lugar}`} · {cuantos(f.fotos, "foto", "fotos")}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-acento">
                    {esAbierto ? "Cerrar" : "Ver"} <ChevronDown className={cn("size-5 transition", esAbierto && "rotate-180")} aria-hidden />
                  </span>
                </span>
                <CuentaCorta className="mt-2.5" ventas={f.ventas_total} gastado={f.costo_papel + f.gastos} ganancia={f.ganancia} />
              </button>
              {esAbierto && <DetalleEvento fila={f} />}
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
