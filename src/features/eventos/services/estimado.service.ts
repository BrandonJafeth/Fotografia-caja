import { supabase } from "@/shared/lib/supabase"
import type { EventoPasado } from "../utils/estimado"

/** Los últimos 200 eventos cerrados bastan para aprender y no crecen sin fin. */
export async function listarEventosPasados(): Promise<EventoPasado[]> {
  const { data, error } = await supabase.rpc("historial_eventos", { p_limite: 200 })
  if (error) {
    // PGRST202 = la función no existe: falta correr la 006; se sigue sin sugerencias
    if (error.code === "PGRST202") return []
    throw error
  }
  return data
}
