import { supabase } from "@/shared/lib/supabase"
import { traerTodo } from "@/shared/lib/traerTodo"
import type { FilaReporte } from "@/shared/types/database.types"

export function reporteEventos(desde: string | null, hasta: string | null, lugarId: string | null): Promise<FilaReporte[]> {
  // la función ya devuelve las filas en orden; con más de 1000 eventos los totales saldrían cortos sin avisar
  return traerTodo((de, a) => supabase.rpc("reporte_eventos", { p_desde: desde, p_hasta: hasta, p_lugar: lugarId }).range(de, a))
}
