import { supabase } from "@/shared/lib/supabase"
import type { PaquetePrecio } from "@/features/precios/calcularPrecio"
import type { Lugar, Paquete, TablesInsert, TablesUpdate } from "@/shared/types/database.types"

export async function listarLugares(): Promise<Lugar[]> {
  const { data, error } = await supabase.from("lugares").select("*").order("nombre")
  if (error) throw error
  return data
}

/** Paquetes (activos e inactivos). lugarId null = todos los lugares visibles. */
export async function listarPaquetes(lugarId: string | null): Promise<Paquete[]> {
  let q = supabase.from("paquetes").select("*").order("cantidad")
  if (lugarId) q = q.eq("lugar_id", lugarId)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function crearLugar(datos: TablesInsert<"lugares">): Promise<Lugar> {
  const { data, error } = await supabase.from("lugares").insert(datos).select().single()
  if (error) throw error
  return data
}

export async function actualizarLugar(id: string, datos: TablesUpdate<"lugares">): Promise<Lugar> {
  const { data, error } = await supabase.from("lugares").update(datos).eq("id", id).select().single()
  if (error) throw error
  return data
}

/** El super admin se pone (o se quita) como encargado del lugar. */
export async function atenderLugar(id: string, perfilId: string | null) {
  const { error } = await supabase.from("lugares").update({ atendido_por: perfilId }).eq("id", id).select("id").single()
  if (error?.code === "PGRST204" || error?.code === "42703") throw new Error("Falta correr 007_caja_cerrada.sql en Supabase")
  if (error) throw error
}

/** Guarda la lista de precios de una sola vez (todo o nada). */
export async function guardarPaquetes(lugarId: string, cambios: PaquetePrecio[]) {
  if (cambios.length === 0) return
  const { error } = await supabase
    .from("paquetes")
    .upsert(cambios.map((c) => ({ ...c, lugar_id: lugarId })), { onConflict: "lugar_id,cantidad" })
  if (error) throw error
}
