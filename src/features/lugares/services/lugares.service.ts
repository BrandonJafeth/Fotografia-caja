import { supabase } from "@/shared/lib/supabase"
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

export async function guardarPaquete(p: { id?: string; lugar_id: string; cantidad: number; precio: number; activo: boolean }) {
  if (p.id) {
    const { error } = await supabase
      .from("paquetes")
      .update({ cantidad: p.cantidad, precio: p.precio, activo: p.activo })
      .eq("id", p.id)
    if (error) throw error
    return
  }
  const { error } = await supabase.from("paquetes").insert(p)
  if (error) {
    if (error.code === "23505") throw new Error(`Ya existe un paquete de ${p.cantidad} fotos en este lugar`)
    throw error
  }
}
