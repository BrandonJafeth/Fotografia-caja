import { supabase } from "@/shared/lib/supabase"
import { queryClient, queryPersister } from "@/shared/lib/queryClient"
import { MENSAJE_VENCIDO, perfilVigente } from "@/app/router/permisos"
import type { Lugar, Perfil } from "@/shared/types/database.types"
import { outbox } from "@/shared/offline/outboxApp"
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
  if (/rate limit|too many/i.test(mensaje)) return "Muchos intentos seguidos. Esperá unos 5 minutos y probá de nuevo."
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
/** Cantidad de operaciones de este usuario que siguen en la cola del teléfono. */
export async function pendientesPropias(): Promise<number> {
  const id = useSesionStore.getState().perfil?.id
  if (!id) return 0
  const { pendientes } = await outbox.obtener()
  return pendientes.filter((o) => o.usuario_id === id).length
}

/**
 * Salida por acceso vencido/desactivado. Si quedan ventas suyas sin subir NO cierra sesión
 * (sin sesión no se pueden subir): marca accesoCerrado y la pantalla pide señal.
 * Devuelve true si cerró sesión.
 */
export async function cerrarSesionSegura(mensaje: string = MENSAJE_VENCIDO): Promise<boolean> {
  if ((await pendientesPropias()) > 0) {
    useSesionStore.setState({ accesoCerrado: true, vistaComo: null })
    return false
  }
  await cerrarSesion(mensaje)
  return true
}

export async function revisarPerfil(): Promise<boolean> {
  const actual = useSesionStore.getState().perfil
  if (!actual) return false
  try {
    // Con señal manda el servidor: si le alargaron el acceso, la hora guardada en el
    // teléfono está vieja y no hay que sacarlo por ella.
    const perfil = await obtenerPerfil(actual.id)
    if (!perfil || !perfilVigente(perfil)) return false
    useSesionStore.getState().setPerfil(perfil)
    // le dieron más tiempo: se reabre la caja si se había cerrado
    if (useSesionStore.getState().accesoCerrado) useSesionStore.setState({ accesoCerrado: false })
    if (perfil.lugar_id) {
      const lugar = await obtenerLugar(perfil.lugar_id)
      if (lugar) useSesionStore.setState({ lugar })
    }
    return true
  } catch {
    // sin señal: se confía en lo guardado
    return perfilVigente(actual)
  }
}
