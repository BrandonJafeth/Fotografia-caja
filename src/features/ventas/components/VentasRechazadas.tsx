import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, Loader2 } from "lucide-react"
import { sileo } from "sileo"
import { useNombres } from "@/features/accesos/hooks/useAccesos"
import { botonSecundario } from "@/shared/components/app/estilos"
import { VerMas } from "@/shared/components/app/VerMas"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFechaHora, mensajeError } from "@/shared/lib/formato"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import { cn } from "@/shared/utils"
import { listarRechazadas, resolverRechazada, type Rechazada } from "../services/ventas.service"

const A_LA_VISTA = 3

/**
 * Encargado / super admin: ventas que un teléfono no pudo subir (turno o caja cerrados, acceso vencido).
 * Se resuelven con una sola pregunta. `turnoId` null = todas las que puede ver.
 */
export function VentasRechazadas({ turnoId = null, lugarId = null }: { turnoId?: string | null; lugarId?: string | null }) {
  const qc = useQueryClient()
  const { data = [] } = useQuery({ queryKey: ["ventas", "rechazadas"], queryFn: listarRechazadas, retry: false, staleTime: 0, refetchInterval: 60_000 })
  // las de este mismo teléfono ya salen en "operaciones con error"
  const errores = useOutboxStore((s) => s.errores)
  const [todas, setTodas] = useState(false)
  const [negar, setNegar] = useState<Rechazada | null>(null)
  const nombre = useNombres(data.map((r) => r.cajero_id))
  const resolver = useMutation({
    mutationFn: resolverRechazada,
    onSuccess: () => Promise.all([["ventas"], ["cierres-caja"], ["corte"], ["reporte"], ["inicio"]].map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })

  const lista = data.filter((r) => (!turnoId || r.turno_id === turnoId) && (!lugarId || r.turnos?.lugar_id === lugarId) && !errores.some((o) => o.id === r.id))
  if (lista.length === 0) return null
  const visibles = todas ? lista : lista.slice(0, A_LA_VISTA)

  const responder = async (r: Rechazada, aceptar: boolean) => {
    try {
      await resolver.mutateAsync({ id: r.id, aceptar })
      sileo.success({ title: aceptar ? "Venta anotada" : "Listo, no se cuenta", duration: 1500 })
    } catch (e) {
      sileo.error({ title: "No se pudo", description: mensajeError(e) })
    }
  }

  return (
    <section aria-label="Ventas sin anotar" data-tour="sin-anotar" className="rounded-2xl border border-aviso/40 bg-aviso/10 p-4">
      <h2 className="flex items-center gap-2 font-semibold text-aviso">
        <AlertTriangle className="size-5" aria-hidden /> {lista.length === 1 ? "1 venta sin anotar" : `${lista.length} ventas sin anotar`}
      </h2>
      <p className="mt-1 text-sm text-foreground">Llegaron con el turno o la caja ya cerrados, o con otro problema. ¿Se vendieron?</p>
      <ul className="mt-3 space-y-2.5">
        {visibles.map((r) => {
          const enCurso = resolver.isPending && resolver.variables.id === r.id
          return (
            <li key={r.id} className="rounded-xl bg-card p-3">
              <p className="font-semibold text-foreground">
                {r.cantidad} {r.cantidad === 1 ? "foto" : "fotos"} · {fmtCRC(r.total)} · {r.metodo === "sinpe" ? "SINPE" : "Efectivo"}
              </p>
              <p className="break-words text-sm text-muted-foreground">
                {nombre(r.cajero_id)} · {fmtFechaHora(r.vendida_en)}
                {!turnoId && r.turnos && ` · ${r.turnos.eventos?.nombre ?? "Evento"}, ${r.turnos.nombre}`}
              </p>
              {r.motivo && <p className="mt-0.5 break-words text-sm text-muted-foreground">{r.motivo}</p>}
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button type="button" disabled={resolver.isPending} onClick={() => void responder(r, true)} className="btn-primario inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold">
                  {enCurso && <Loader2 className="size-4 animate-spin" />} Sí se vendió
                </button>
                <button type="button" disabled={resolver.isPending} onClick={() => setNegar(r)} className={cn(botonSecundario, "min-h-12 px-2 py-2")}>
                  No se vendió
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {lista.length > visibles.length && (
        <div className="mt-2.5">
          <VerMas quedan={lista.length - visibles.length} onClick={() => setTodas(true)} />
        </div>
      )}
      <ConfirmModal
        open={!!negar}
        onOpenChange={(o) => !o && setNegar(null)}
        onConfirm={() => {
          if (negar) void responder(negar, false)
          setNegar(null)
        }}
        title="¿Seguro que no se vendió?"
        description={negar ? `${fmtCRC(negar.total)} de ${nombre(negar.cajero_id)} no se van a contar en la caja.` : undefined}
        confirmText="No se vendió"
        variant="destructive"
      />
    </section>
  )
}
