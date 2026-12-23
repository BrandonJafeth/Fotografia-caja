import { useState } from "react"
import { CheckCircle2, RotateCcw, TriangleAlert, Wallet } from "lucide-react"
import { sileo } from "sileo"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { useNombres } from "@/features/accesos/hooks/useAccesos"
import { panelClass } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFechaHora, mensajeError } from "@/shared/lib/formato"
import type { CierreCaja } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { cierreDeCaja } from "../cajaCerrada"
import { cuadre } from "../cuadre"
import { CerrarCaja } from "./CerrarCaja"
import { useCierres, useReabrirCierre } from "../hooks/useCaja"
import { MENSAJE_FALTA_SQL_CAJA } from "../services/caja.service"

/** Encargado / super admin: cierran la caja del turno, o ven quién la cerró y si cuadró. */
export function CierresTurno({ turnoId, hayVentas, porSubir }: { turnoId: string; hayVentas: boolean; porSubir: number }) {
  const miId = useSesionStore((s) => s.perfil?.id ?? null)
  const { isOnline } = useNetwork()
  const { data: cierres = [], error, isLoading } = useCierres([turnoId])
  const nombre = useNombres(cierres.map((c) => c.cajero_id))
  const reabrir = useReabrirCierre()
  const [aReabrir, setAReabrir] = useState<CierreCaja | null>(null)
  const mio = cierreDeCaja(cierres, turnoId, miId)
  // Lo cerré yo, no cuadró y falta decir qué pasó: se pide la nota aquí mismo
  const faltaNota = mio?.cajero_id === miId && mio.diferencia !== 0 && !mio.nota
  const cerrar =
    faltaNota || (!mio && hayVentas) ? (
      <CerrarCaja key={turnoId} turnoId={turnoId} cierre={mio} porSubir={porSubir} sinSenal={!isOnline} plegado />
    ) : null

  // Sin el SQL 003 la tabla no existe: no se muestra nada (las ventas siguen funcionando)
  if (isLoading || error?.message === MENSAJE_FALTA_SQL_CAJA) return null
  if (cierres.length === 0) return cerrar

  return (
    <>
    {cerrar}
    <section aria-labelledby={`cierres-${turnoId}`} data-tour="cierres-caja">
      <h2 id={`cierres-${turnoId}`} className="mb-2 flex items-center gap-2 font-semibold text-foreground">
        <Wallet className="size-5 text-acento" /> Cierre de caja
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
                    {fmtFechaHora(c.creado_en)} · {c.ventas} {c.ventas === 1 ? "venta" : "ventas"}{!c.turno_completo && " (solo las suyas)"} · SINPE {fmtCRC(c.sinpe)}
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
                <RotateCcw className="size-3.5" /> Volver a abrir la caja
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
            sileo.success({ title: "Listo: la caja está abierta otra vez", duration: 1800 })
          } catch (e) {
            sileo.error({ title: "No se pudo", description: mensajeError(e) })
          }
          setAReabrir(null)
        }}
        title="¿Volver a abrir la caja?"
        description={aReabrir ? `Se borra el conteo de ${nombre(aReabrir.cajero_id)} (${fmtCRC(aReabrir.efectivo_contado)}) y se puede vender otra vez en este turno. Al final hay que contar y cerrar de nuevo.` : undefined}
        confirmText="Sí, abrirla"
      />
    </section>
    </>
  )
}
