import { supabase } from "@/shared/lib/supabase"
import type { CierreCaja } from "@/shared/types/database.types"

export const MENSAJE_FALTA_SQL_CAJA = "Falta correr 003_cierre_de_caja.sql en Supabase (cierre de caja)"

function traducir(error: { code?: string; message: string }): Error {
  if (error.code === "PGRST202" || error.code === "42P01" || /could not find the function|does not exist/i.test(error.message)) {
    return new Error(MENSAJE_FALTA_SQL_CAJA)
  }
  return new Error(error.message)
}

/** El cajero manda lo que contó en efectivo. Una sola vez por turno; devuelve si cuadró. */
export async function cerrarCaja(v: { turnoId: string; efectivo: number; nota?: string | null }): Promise<CierreCaja> {
  const { data, error } = await supabase.rpc("cerrar_caja", { p_turno: v.turnoId, p_efectivo: v.efectivo, p_nota: v.nota ?? null })
  if (error) throw traducir(error)
  return data
}

export async function guardarNotaCierre(v: { turnoId: string; nota: string }) {
  const { error } = await supabase.rpc("nota_cierre", { p_turno: v.turnoId, p_nota: v.nota })
  if (error) throw traducir(error)
}

/** Cierres que puede ver quien llama (los propios, o los del lugar si administra). */
export async function listarCierres(turnoIds: string[]): Promise<CierreCaja[]> {
  if (turnoIds.length === 0) return []
  const { data, error } = await supabase.from("cierres_caja").select("*").in("turno_id", turnoIds).order("creado_en", { ascending: false })
  if (error) throw traducir(error)
  return data
}

/** Encargado/super admin: borra el conteo para que el cajero vuelva a contar. */
export async function reabrirCierre(cierreId: string) {
  const { error } = await supabase.rpc("reabrir_cierre", { p_cierre: cierreId })
  if (error) throw traducir(error)
}
