import { supabase } from "@/shared/lib/supabase"
import { queryClient } from "@/shared/lib/queryClient"
import { clasificarError } from "./clasificarError"
import { outbox, useOutboxStore } from "./outboxApp"
import type { Operacion, ResultadoEnvio, ResultadoSync } from "./outbox"

export const MENSAJE_FALTA_SQL_CORREGIR =
  "La base todavía no permite corregir ventas subidas (falta correr 002_corregir_ventas_y_vencidos.sql)"

/** Sube una operación. Reintentarla nunca duplica (upsert con ignoreDuplicates por id). */
export async function enviarOperacion(op: Operacion): Promise<ResultadoEnvio> {
  switch (op.tipo) {
    case "venta": {
      const { error, status } = await supabase
        .from("ventas")
        .upsert(op.datos, { onConflict: "id", ignoreDuplicates: true })
      return clasificarError(error, status)
    }
    case "gasto": {
      const { error, status } = await supabase
        .from("gastos")
        .upsert(op.datos, { onConflict: "id", ignoreDuplicates: true })
      return clasificarError(error, status)
    }
    case "correccion": {
      const { error, status } = await supabase.rpc("corregir_venta", op.datos)
      if (error && (error.code === "PGRST202" || /could not find the function/i.test(error.message))) {
        return { ok: false, reintentable: false, mensaje: MENSAJE_FALTA_SQL_CORREGIR }
      }
      return clasificarError(error, status)
    }
    case "corte": {
      const { error, status } = await supabase.rpc("registrar_corte", op.datos)
      const r = clasificarError(error, status)
      // Cerrar dos veces el mismo turno (reintento) no es un error real
      if (!r.ok && !r.reintentable && op.datos.p_cerrar && /ya está cerrado/i.test(r.mensaje)) return { ok: true }
      return r
    }
  }
}

const CLAVES_A_REFRESCAR = [["ventas"], ["gastos"], ["corte"], ["turnos"], ["reporte"], ["inicio"]]

/**
 * Sincroniza la cola. Seguro llamarlo muchas veces: un solo proceso a la vez.
 * Devuelve null si no hay señal o no hay sesión válida (se reintenta después).
 */
export async function sincronizarAhora(): Promise<ResultadoSync | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return null
  const { pendientes } = await outbox.obtener()
  if (pendientes.length === 0) return { subidas: 0, conError: 0, pendientes: 0, detenidaPorRed: false }

  // getSession() renueva el token si venció; si falla por red no borra la sesión.
  const { data } = await supabase.auth.getSession()
  const usuarioId = data.session?.user.id
  if (!usuarioId) return null

  useOutboxStore.setState({ sincronizando: true })
  try {
    const r = await outbox.sincronizar(enviarOperacion, usuarioId)
    if (r.subidas > 0 || r.conError > 0) {
      await Promise.all(CLAVES_A_REFRESCAR.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
    }
    return r
  } finally {
    useOutboxStore.setState({ sincronizando: false, ultimaSync: new Date().toISOString() })
  }
}
