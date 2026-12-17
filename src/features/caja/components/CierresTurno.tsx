import { useState } from "react"
import { CheckCircle2, RotateCcw, TriangleAlert, Wallet } from "lucide-react"
import { sileo } from "sileo"
import { usePerfiles } from "@/features/accesos/hooks/useAccesos"
import { panelClass } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFechaHora, mensajeError } from "@/shared/lib/formato"
import type { CierreCaja } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { cuadre } from "../cuadre"
import { useCierres, useReabrirCierre } from "../hooks/useCaja"
import { MENSAJE_FALTA_SQL_CAJA } from "../services/caja.service"

/** Encargado / super admin: cómo cerró su caja cada cajero en este turno. */
export function CierresTurno({ turnoId, lugarId }: { turnoId: string; lugarId: string | null }) {
  const { data: cierres = [], error } = useCierres([turnoId])
  const { data: perfiles = [] } = usePerfiles(lugarId)
  const reabrir = useReabrirCierre()
  const [aReabrir, setAReabrir] = useState<CierreCaja | null>(null)
  const nombre = (id: string) => perfiles.find((p) => p.id === id)?.nombre ?? "Cajero"

  // Sin el SQL 003 la tabla no existe: no se muestra nada (las ventas siguen funcionando)
  if (error?.message === MENSAJE_FALTA_SQL_CAJA || cierres.length === 0) return null

  return (
    <section aria-labelledby={`cierres-${turnoId}`} data-tour="cierres-caja">
      <h2 id={`cierres-${turnoId}`} className="mb-2 flex items-center gap-2 font-semibold text-foreground">
        <Wallet className="size-5 text-acento" /> Cierres de caja
      </h2>
      <ul className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
        {cierres.map((c) => {
          const r = cuadre(c.diferencia)
          return (
            <li key={c.id} className="grid gap-1 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{nombre(c.cajero_id)}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmtFechaHora(c.creado_en)} · {c.ventas} ventas · SINPE {fmtCRC(c.sinpe)}
                  </p>
                </div>
                {r.tipo === "cuadra" ? (
                  <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-exito">
                    <CheckCircle2 className="size-4" /> Cuadra
                  </span>
                ) : (
                  <span className={cn("flex shrink-0 items-center gap-1 text-sm font-semibold", r.tipo === "falta" ? "text-destructive" : "text-aviso")}>
                    <TriangleAlert className="size-4" /> {r.tipo === "falta" ? "Falta" : "Sobra"} <span className="cifra">{fmtCRC(r.monto)}</span>
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Entregó <span className="cifra font-semibold text-foreground">{fmtCRC(c.efectivo_contado)}</span> · debía{" "}
                <span className="cifra font-semibold text-foreground">{fmtCRC(c.efectivo_esperado)}</span>
              </p>
              {c.nota && <p className="text-sm text-foreground">“{c.nota}”</p>}
              <button
                type="button"
                onClick={() => setAReabrir(c)}
                className="-ml-2 flex min-h-10 w-fit items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-acento hover:bg-accent"
              >
                <RotateCcw className="size-3.5" /> Que vuelva a contar
              </button>
            </li>
          )
        })}
      </ul>
      <ConfirmModal
        open={!!aReabrir}
        onOpenChange={(o) => !o && setAReabrir(null)}
        onConfirm={async () => {
          if (!aReabrir) return
          try {
            await reabrir.mutateAsync(aReabrir.id)
            sileo.success({ title: "Listo: puede volver a contar", duration: 1800 })
          } catch (e) {
            sileo.error({ title: "No se pudo", description: mensajeError(e) })
          }
          setAReabrir(null)
        }}
        title="¿Que vuelva a contar?"
        description={aReabrir ? `Se borra el conteo de ${nombre(aReabrir.cajero_id)} (${fmtCRC(aReabrir.efectivo_contado)}) y lo hace de nuevo.` : undefined}
        confirmText="Sí, que cuente de nuevo"
      />
    </section>
  )
}
