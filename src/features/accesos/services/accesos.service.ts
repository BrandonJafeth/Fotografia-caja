import { FunctionsHttpError } from "@supabase/supabase-js"
import { supabase } from "@/shared/lib/supabase"
import type { Perfil, Rol } from "@/shared/types/database.types"

export interface NuevoAcceso {
  nombre: string
  rol: Exclude<Rol, "super_admin">
  lugar_id?: string
  horas?: number
}

export interface AccesoCreado {
  usuario: string
  pin: string
  rol: Rol
  lugar_id: string
  expira_en: string | null
}

export async function crearAcceso(v: NuevoAcceso): Promise<AccesoCreado> {
  const { data, error } = await supabase.functions.invoke<AccesoCreado>("crear-acceso", { body: v })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const cuerpo = await error.context.json().catch(() => null)
      throw new Error(cuerpo?.error ?? "No se pudo crear el acceso")
    }
    throw new Error(error.message)
  }
  if (!data) throw new Error("Respuesta vacía del servidor")
  return data
}

export async function listarPerfiles(lugarId: string | null): Promise<Perfil[]> {
  let q = supabase.from("perfiles").select("*").neq("rol", "super_admin").order("creado_en", { ascending: false })
  if (lugarId) q = q.eq("lugar_id", lugarId)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function cambiarActivo(id: string, activo: boolean) {
  const { data, error } = await supabase.from("perfiles").update({ activo }).eq("id", id).select("id")
  if (error) throw error
  if (!data.length) throw new Error("Sin permiso para cambiar este acceso")
}
