import { useQuery } from "@tanstack/react-query"
import { History } from "lucide-react"
import { useNombres } from "@/features/accesos/hooks/useAccesos"
import { panelClass } from "@/shared/components/app/estilos"
import { fmtFechaHora } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { listarBitacora } from "../services/ventas.service"

/** Super admin: cajas reabiertas, gastos y papel cambiados (SQL 008). Sin la tabla no muestra nada. */
export function HistorialCambios({ turnoId, eventoId }: { turnoId: string; eventoId: string }) {
  const { data = [] } = useQuery({
    queryKey: ["ventas", "bitacora", turnoId, eventoId],
    queryFn: () => listarBitacora(turnoId, eventoId),
    retry: false,
  })
  const nombre = useNombres(data.map((b) => b.quien))
  if (data.length === 0) return null

  return (
    <section aria-labelledby="historial-cambios">
      <h2 id="historial-cambios" className="mb-2 flex items-center gap-2 font-semibold text-foreground">
        <History className="size-5 text-acento" aria-hidden /> Cambios en caja, papel y gastos
      </h2>
      <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
        {data.map((b) => (
          <li key={b.id} className="px-4 py-3">
            <p className="break-words text-foreground">{b.detalle}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {nombre(b.quien)} · {fmtFechaHora(b.creado_en)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
