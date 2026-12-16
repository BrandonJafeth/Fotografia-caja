import { supabase } from "@/shared/lib/supabase"
import type { FilaReporte } from "@/shared/types/database.types"

export async function reporteEventos(desde: string | null, hasta: string | null, lugarId: string | null): Promise<FilaReporte[]> {
  const { data, error } = await supabase.rpc("reporte_eventos", { p_desde: desde, p_hasta: hasta, p_lugar: lugarId })
  if (error) throw error
  return data
}
