import { useState } from "react"
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react"
import { sileo } from "sileo"
import { outbox, useOutboxStore } from "@/shared/offline/outboxApp"
import { esVentaRechazada } from "@/shared/offline/rechazadas"
import { sincronizarAhora } from "@/shared/offline/sync"
import type { Operacion } from "@/shared/offline/outbox"
import { resolverRechazada } from "../services/ventas.service"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { fmtCRC, fmtFechaHora } from "@/shared/lib/formato"

function describir(op: Operacion) {
  switch (op.tipo) {
    case "venta":
      return `Venta: ${op.datos.cantidad} fotos · ${fmtCRC(op.extra.total)} · ${op.datos.metodo === "sinpe" ? "SINPE" : "Efectivo"}`
    case "correccion":
      return op.datos.p_cantidad === 0
        ? `Anular venta de ${op.extra.antes.cantidad} fotos · ${fmtCRC(op.extra.antes.total)}`
        : `Corregir venta: ${op.extra.antes.cantidad} → ${op.datos.p_cantidad} fotos · ${fmtCRC(op.extra.total)}`
    case "gasto":
      return `Gasto: ${op.datos.concepto} · ${fmtCRC(op.datos.monto)}`
    case "corte":
      return `Corte de papel${op.datos.p_cerrar ? " y cierre de turno" : ""}`
  }
}

/**
 * Operaciones que el servidor rechazó. No se pierden: se pueden reintentar.
 * Descartar borra el único rastro de una venta ya cobrada: solo encargado o super admin.
 * Reintentar la de otra persona la deja a nombre de quien la manda: también solo ellos.
 */
export function OperacionesConError() {
  const errores = useOutboxStore((s) => s.errores)
  const usuarioId = useSesionStore((s) => s.perfil?.id)
  const administra = useSesionStore((s) => s.perfil?.rol === "super_admin" || s.perfil?.rol === "encargado")
  const [descartar, setDescartar] = useState<Operacion | null>(null)

  if (errores.length === 0) return null

  const reintentar = async (op: Operacion) => {
    if (!usuarioId) return
    await outbox.reintentarError(op.id, usuarioId)
    const r = await sincronizarAhora()
    if (r && r.conError === 0 && !r.detenidaPorRed) sileo.success({ title: "Subida", duration: 1500 })
  }

  return (
    <div className="rounded-2xl border border-destructive/50 bg-destructive/10 p-4">
      <p className="flex items-center gap-2 font-bold text-destructive">
        <AlertTriangle className="size-5" /> {errores.length} {errores.length === 1 ? "operación" : "operaciones"} con error en este teléfono
      </p>
      <p className="mt-1 text-sm text-foreground">
        {administra
          ? "El servidor no las aceptó. Revisá el motivo; “Reintentar” las vuelve a mandar a tu nombre."
          : "No están en la cuenta. Avisale al encargado antes de cerrar la caja: con señal, las ve en Ventas y las anota."}
      </p>
      <ul className="mt-3 space-y-2">
        {errores.map((op) => (
          <li key={op.id} className="rounded-xl bg-card p-3 text-sm">
            <p className="font-semibold text-foreground">{describir(op)}</p>
            <p className="text-xs text-muted-foreground">{fmtFechaHora(op.creada_en)}</p>
            <p className="mt-1 text-xs text-destructive">{op.error}</p>
            <div className="mt-2 flex gap-2">
              {(administra || op.usuario_id === usuarioId) && <button type="button" onClick={() => reintentar(op)} className="flex items-center gap-1 min-h-11 rounded-lg bg-primary/15 px-3 py-1.5 text-sm font-semibold text-acento">
                <RotateCcw className="size-3.5" /> Reintentar
              </button>}
              {administra && <button type="button" onClick={() => setDescartar(op)} className="flex items-center gap-1 min-h-11 rounded-lg px-3 py-1.5 text-sm font-semibold text-destructive">
                <Trash2 className="size-3.5" /> Descartar
              </button>}
            </div>
          </li>
        ))}
      </ul>
      <ConfirmModal
        open={!!descartar}
        onOpenChange={(o) => !o && setDescartar(null)}
        onConfirm={async () => {
          if (descartar) {
            // que tampoco quede preguntando en los otros teléfonos; sin señal igual se quita de este
            if (esVentaRechazada(descartar)) await resolverRechazada({ id: descartar.id, aceptar: false }).catch(() => undefined)
            await outbox.descartarError(descartar.id)
          }
          setDescartar(null)
        }}
        title="¿Descartar esta operación?"
        description="Se borra de este teléfono y no se va a subir. Si es una venta que sí se cobró, no la descartés: esa plata quedaría sin anotar."
        confirmText="Descartar"
        variant="destructive"
      />
    </div>
  )
}
