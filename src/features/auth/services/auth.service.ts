import { supabase } from "@/shared/lib/supabase"
import { queryClient, queryPersister } from "@/shared/lib/queryClient"
import { MENSAJE_VENCIDO, perfilVigente } from "@/app/router/permisos"
import type { Lugar, Perfil } from "@/shared/types/database.types"
import { useSesionStore } from "../store/useSesionStore"
import { correoDesdeUsuario } from "./credenciales"

export const ACCESO_DOMINIO = import.meta.env.VITE_ACCESO_DOMINIO as string | undefined

export async function obtenerPerfil(id: string): Promise<Perfil | null> {
  const { data, error } = await supabase.from("perfiles").select("*").eq("id", id).maybeSingle()
  if (error) throw error
  return data
}

export async function obtenerLugar(id: string): Promise<Lugar | null> {
  const { data, error } = await supabase.from("lugares").select("*").eq("id", id).maybeSingle()
  if (error) throw error
  return data
}

function traducirErrorLogin(mensaje: string): string {
  if (/invalid login credentials/i.test(mensaje)) return "Usuario o PIN incorrecto"
  if (/failed to fetch|network|load failed/i.test(mensaje)) return "Sin conexión. Para entrar la primera vez se ocupa internet."
  return mensaje
}

export async function iniciarSesion(usuario: string, clave: string): Promise<Perfil> {
  if (!usuario.includes("@") && !ACCESO_DOMINIO) {
    throw new Error("Falta configurar VITE_ACCESO_DOMINIO")
  }
  const email = correoDesdeUsuario(usuario, ACCESO_DOMINIO ?? "")
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: clave })
  if (error) throw new Error(traducirErrorLogin(error.message))

  const perfil = await obtenerPerfil(data.user.id)
  if (!perfil) {
    await supabase.auth.signOut({ scope: "local" })
    throw new Error("Este usuario no tiene un perfil asignado. Hablá con el encargado.")
  }
  if (!perfilVigente(perfil)) {
    await supabase.auth.signOut({ scope: "local" })
    throw new Error(MENSAJE_VENCIDO)
  }
  const lugar = perfil.lugar_id ? await obtenerLugar(perfil.lugar_id) : null

  // Si otro usuario usó este teléfono antes, no mezclar su caché
  const anterior = useSesionStore.getState().perfil
  if (anterior && anterior.id !== perfil.id) {
    queryClient.clear()
    await queryPersister.removeClient()
  }
  useSesionStore.getState().setSesion(perfil, lugar)
  return perfil
}

/**
 * Cierra la sesión local (funciona sin señal). La cola de ventas NO se borra:
 * queda en el teléfono para subirse después.
 */
export async function cerrarSesion(mensaje?: string) {
  try {
    await supabase.auth.signOut({ scope: "local" })
  } catch {
    // sin señal o sesión ya inválida: igual se limpia lo local
  }
  queryClient.clear()
  await queryPersister.removeClient()
  useSesionStore.getState().limpiar(mensaje ?? null)
}

/** Refresca el perfil desde el servidor. Devuelve false si hay que sacar al usuario. */
export async function revisarPerfil(): Promise<boolean> {
  const actual = useSesionStore.getState().perfil
  if (!actual) return false
  if (!perfilVigente(actual)) return false
  try {
    const perfil = await obtenerPerfil(actual.id)
    if (!perfil || !perfilVigente(perfil)) return false
    useSesionStore.getState().setPerfil(perfil)
    if (perfil.lugar_id) {
      const lugar = await obtenerLugar(perfil.lugar_id)
      if (lugar) useSesionStore.setState({ lugar })
    }
    return true
  } catch {
    // sin señal: se confía en lo guardado
    return true
  }
}
