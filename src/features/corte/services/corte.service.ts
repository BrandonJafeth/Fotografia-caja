import { supabase } from "@/shared/lib/supabase"
import { outbox, nuevoId } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import type { EstadoCorte } from "@/shared/types/database.types"

export async function obtenerEstadoCorte(turnoId: string): Promise<EstadoCorte | null> {
  const { data, error } = await supabase.rpc("estado_corte", { p_turno: turnoId })
  if (error) throw error
  return data[0] ?? null
}

export interface DatosCorte {
  turnoId: string
  inicial: number | null
  sucio: number | null
  final: number | null
  cerrar: boolean
  usuarioId: string
}

/** Va a la cola (sirve sin señal) y se intenta subir de una vez. */
export async function registrarCorte(d: DatosCorte) {
  await outbox.agregar({
    tipo: "corte",
    id: nuevoId(),
    usuario_id: d.usuarioId,
    datos: {
      p_turno: d.turnoId,
      p_papel_inicial: d.inicial,
      p_papel_sucio: d.sucio,
      p_papel_final: d.final,
      p_cerrar: d.cerrar,
    },
  })
  return sincronizarAhora()
}

/** Papel esperado y diferencia (misma cuenta que estado_corte en SQL) */
export function cuentaPapel(inicial: number | null, fotos: number, sucio: number, final: number | null) {
  const esperado = inicial === null ? null : inicial - fotos - sucio
  const diferencia = esperado === null || final === null ? null : final - esperado
  return { esperado, diferencia }
}
