import { supabase } from "@/shared/lib/supabase"
import { queryClient } from "@/shared/lib/queryClient"
import { clasificarError } from "./clasificarError"
import { outbox, useOutboxStore } from "./outboxApp"
import { esVentaRechazada, reportarRechazadas } from "./rechazadas"
import type { Operacion, ResultadoEnvio, ResultadoSync } from "./outbox"

export const MENSAJE_FALTA_SQL_CORREGIR =
  "La base todavía no permite corregir ventas subidas (falta correr 002_corregir_ventas_y_vencidos.sql)"

/** Sube una operación. Reintentarla nunca duplica (upsert con ignoreDuplicates por id). */
export async function enviarOperacion(op: Operacion): Promise<ResultadoEnvio> {
  switch (op.tipo) {
    case "venta": {
      const subir = (datos: typeof op.datos) => supabase.from("ventas").upsert(datos, { onConflict: "id", ignoreDuplicates: true })
      let { error, status } = await subir(op.datos)
      if (error?.code === "PGRST204" && op.datos.cobrado !== undefined) {
        // Base sin el SQL 009: se sube como antes
        ;({ error, status } = await subir({ ...op.datos, cobrado: undefined }))
      }
      return clasificarError(error, status)
    }
    case "gasto": {
      const { error, status } = await supabase
        .from("gastos")
        .upsert(op.datos, { onConflict: "id", ignoreDuplicates: true })
      return clasificarError(error, status)
    }
    case "correccion": {
      const sinFuncion = (e: typeof error) => !!e && (e.code === "PGRST202" || /could not find the function/i.test(e.message))
      let { error, status } = await supabase.rpc("corregir_venta", op.datos)
      if (sinFuncion(error) && op.datos.p_cobrado !== undefined) {
        ;({ error, status } = await supabase.rpc("corregir_venta", { ...op.datos, p_cobrado: undefined }))
      }
      if (sinFuncion(error)) {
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
  const { pendientes, errores } = await outbox.obtener()
  const rechazadas = errores.some(esVentaRechazada)
  if (pendientes.length === 0 && !rechazadas) return { subidas: 0, conError: 0, pendientes: 0, detenidaPorRed: false }

  // getSession() renueva el token si venció; si falla por red no borra la sesión.
  const { data } = await supabase.auth.getSession()
  const usuarioId = data.session?.user.id
  if (!usuarioId) return null

  useOutboxStore.setState({ sincronizando: true })
  try {
    const r = await outbox.sincronizar(enviarOperacion, usuarioId)
    const quitadas = rechazadas || r.conError > 0 ? await reportarRechazadas().catch(() => 0) : 0
    if (r.subidas > 0 || r.conError > 0 || quitadas > 0) {
      await Promise.all(CLAVES_A_REFRESCAR.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
    }
    return r
  } finally {
    useOutboxStore.setState({ sincronizando: false, ultimaSync: new Date().toISOString() })
  }
}
