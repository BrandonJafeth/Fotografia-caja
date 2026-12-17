import { supabase } from "@/shared/lib/supabase"
import { traerTodo } from "@/shared/lib/traerTodo"
import type { VentaResumen } from "./resumen"

/** Ventas no anuladas de todos los lugares desde una hora (para el panel global). */
export function ventasDesde(desdeISO: string): Promise<VentaResumen[]> {
  return traerTodo((desde, hasta) =>
    supabase
      .from("ventas")
      .select("lugar_id, cantidad, total, metodo")
      .eq("anulada", false)
      .gte("vendida_en", desdeISO)
      // orden estable para que las páginas no se repitan ni se salten filas
      .order("id")
      .range(desde, hasta),
  )
}
