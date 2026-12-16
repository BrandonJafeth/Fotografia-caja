import { supabase } from "@/shared/lib/supabase"
import type { VentaResumen } from "./resumen"

/** Ventas no anuladas de todos los lugares desde una hora (para el panel global). */
export async function ventasDesde(desdeISO: string): Promise<VentaResumen[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select("lugar_id, cantidad, total, metodo")
    .eq("anulada", false)
    .gte("vendida_en", desdeISO)
  if (error) throw error
  return data
}
