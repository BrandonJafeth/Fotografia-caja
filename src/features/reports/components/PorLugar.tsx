import { ChevronRight } from "lucide-react"
import { panelClass } from "@/shared/components/app/estilos"
import { fmtCRC } from "@/shared/lib/formato"
import type { FilaReporte } from "@/shared/types/database.types"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { cn } from "@/shared/utils"
import { agruparPorLugar } from "../utils/porLugar"

/** Super admin viendo todos: cada lugar en una línea; tocarlo entra a ese lugar. */
export function PorLugar({ filas, onEntrar }: { filas: FilaReporte[]; onEntrar: (lugarId: string) => void }) {
  const lista = useDeAPoco(agruparPorLugar(filas), null, 20)
  return (
    <section aria-labelledby="por-lugar-titulo" data-tour="por-lugar">
      <h2 id="por-lugar-titulo" className="titular text-xl text-foreground">
        Lugar por lugar
      </h2>
      <p className="mb-2 text-sm text-muted-foreground">El que más vendió va primero. Tocá uno para ver sus ventas, papel y gastos.</p>
      <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
        {lista.visibles.map((l) => (
          <li key={l.lugar_id}>
            <button type="button" onClick={() => onEntrar(l.lugar_id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-accent">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-base font-semibold leading-snug text-foreground">{l.lugar}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {l.eventos} {l.eventos === 1 ? "evento" : "eventos"} · vendió <span className="cifra">{fmtCRC(l.ventas)}</span>
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className={cn("cifra block text-base font-bold", l.ganancia >= 0 ? "text-exito" : "text-destructive")}>{fmtCRC(l.ganancia)}</span>
                <span className="block text-sm text-muted-foreground">{l.ganancia >= 0 ? "ganancia" : "pérdida"}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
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
