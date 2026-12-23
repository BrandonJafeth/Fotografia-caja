import { FunctionsHttpError } from "@supabase/supabase-js"
import { supabase } from "@/shared/lib/supabase"
import { traerTodo } from "@/shared/lib/traerTodo"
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
  /** true si es un PIN nuevo para un acceso que ya existía */
  nuevo_pin?: boolean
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

/** Los accesos se acumulan (uno por persona y evento): sin traerTodo, pasados 1000 faltarían los más viejos. */
export function listarPerfiles(lugarId: string | null): Promise<Perfil[]> {
  return traerTodo((desde, hasta) => {
    const q = supabase.from("perfiles").select("*").neq("rol", "super_admin").order("creado_en", { ascending: false }).order("id").range(desde, hasta)
    return lugarId ? q.eq("lugar_id", lugarId) : q
  })
}

/** Solo encargados, de todos los lugares (Resumen y Encargados no necesitan a los cajeros). */
export function listarEncargados(): Promise<Perfil[]> {
  return traerTodo((desde, hasta) =>
    supabase.from("perfiles").select("*").eq("rol", "encargado").order("creado_en", { ascending: false }).order("id").range(desde, hasta),
  )
}

/** Nombres de quienes vendieron o cerraron caja (también super admins, que no salen en Accesos). */
export async function listarNombres(ids: string[]): Promise<Pick<Perfil, "id" | "nombre">[]> {
  const { data, error } = await supabase.from("perfiles").select("id, nombre").in("id", ids)
  if (error) throw error
  return data
}

export async function cambiarActivo(id: string, activo: boolean) {
  const { data, error } = await supabase.from("perfiles").update({ activo }).eq("id", id).select("id")
  if (error) throw error
  if (!data.length) throw new Error("Sin permiso para cambiar este acceso")
}

/** Cambios a un acceso que ya existe (las reglas de la base deciden quién puede). */
export type CambioAcceso = Partial<Pick<Perfil, "nombre" | "expira_en" | "activo">>

export async function actualizarAcceso(id: string, cambio: CambioAcceso) {
  const { data, error } = await supabase.from("perfiles").update(cambio).eq("id", id).select("id")
  if (error) throw error
  if (!data.length) throw new Error("Sin permiso para cambiar este acceso")
}

/** Otro PIN para el mismo usuario (el anterior deja de servir). Pasa por la Edge Function. */
export async function nuevoPin(perfilId: string): Promise<AccesoCreado> {
  const { data, error } = await supabase.functions.invoke<AccesoCreado>("crear-acceso", { body: { accion: "nuevo_pin", perfil_id: perfilId } })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const cuerpo = await error.context.json().catch(() => null)
      // función sin actualizar: todavía no conoce "nuevo_pin" y pide nombre
      if (cuerpo?.error?.startsWith("Nombre requerido")) throw new Error("Falta actualizar la función crear-acceso en Supabase")
      throw new Error(cuerpo?.error ?? "No se pudo cambiar el PIN")
    }
    throw new Error(error.message)
  }
  if (!data?.pin) throw new Error("Falta actualizar la función crear-acceso en Supabase")
  return data
}
