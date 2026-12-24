import { supabase } from "@/shared/lib/supabase"
import type { Operacion, OpVenta } from "./outbox"
import { outbox } from "./outboxApp"

export const esVentaRechazada = (o: Operacion): o is OpVenta => o.tipo === "venta"

/**
 * Avisa a la base de las ventas que rechazó, para que el encargado las vea desde su teléfono
 * (SQL 009). Si ya las resolvió, se quitan de este. Nunca estorba: si falla, se intenta luego
 * y la venta sigue guardada aquí.
 */
export async function reportarRechazadas(): Promise<number> {
  const { errores } = await outbox.obtener()
  let quitadas = 0
  for (const op of errores.filter(esVentaRechazada)) {
    const { data: resuelta, error } = await supabase.rpc("reportar_rechazada", {
      p_id: op.datos.id,
      p_turno: op.datos.turno_id,
      p_cajero: op.usuario_id,
      p_cantidad: op.datos.cantidad,
      p_metodo: op.datos.metodo,
      p_total: op.extra.total,
      p_vendida_en: op.datos.vendida_en,
      p_motivo: op.error ?? null,
    })
    if (error || !resuelta) continue
    await outbox.descartarError(op.id)
    quitadas++
  }
  return quitadas
}
