import { ChevronRight } from "lucide-react"
import { panelClass } from "@/shared/components/app/estilos"
import { CuentaCorta } from "@/shared/components/app/Cuenta"
import type { FilaReporte } from "@/shared/types/database.types"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { cn } from "@/shared/utils"
import { agruparPorLugar } from "../utils/porLugar"
import { cuantos } from "../utils/textoReporte"

/** Super admin viendo todos: cada lugar en una línea; tocarlo entra a ese lugar. */
export function PorLugar({ filas, onEntrar }: { filas: FilaReporte[]; onEntrar: (lugarId: string) => void }) {
  const lista = useDeAPoco(agruparPorLugar(filas), null, 20)
  return (
    <section aria-labelledby="por-lugar-titulo" data-tour="por-lugar">
      <h2 id="por-lugar-titulo" className="titular text-xl text-foreground">
        Lugar por lugar
      </h2>
      <p className="mb-2 text-sm text-muted-foreground">El que más vendió va primero. Tocá uno para ver sus eventos.</p>
      <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
        {lista.visibles.map((l) => (
          <li key={l.lugar_id}>
            <button type="button" onClick={() => onEntrar(l.lugar_id)} className="block w-full px-4 py-3.5 text-left transition hover:bg-accent">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block break-words text-[1.05rem] font-semibold leading-snug text-foreground">{l.lugar}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {cuantos(l.eventos, "evento", "eventos")} · {cuantos(l.fotos, "foto", "fotos")}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-acento">
                  Ver <ChevronRight className="size-5" aria-hidden />
                </span>
              </span>
              <CuentaCorta className="mt-2.5" ventas={l.ventas} gastado={l.gastado} ganancia={l.ganancia} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2.5">
        <VerMas quedan={lista.quedan} paso={20} onClick={lista.verMas} />
      </div>
    </section>
  )
}
