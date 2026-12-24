import { supabase } from "@/shared/lib/supabase"
import { traerTodo } from "@/shared/lib/traerTodo"
import { juntarAvisos, type AvisoPlata, type VentaResumen } from "./resumen"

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

export type AvisoConTurno = AvisoPlata & { turno: string }

/** Turnos con faltante de caja o muchos cambios del cajero desde una hora. */
export async function avisosPlata(desdeISO: string, yo: string | null): Promise<AvisoConTurno[]> {
  const [cierres, cambiadas] = await Promise.all([
    supabase.from("cierres_caja").select("turno_id, lugar_id, diferencia, creado_en").lt("diferencia", 0).gte("creado_en", desdeISO).limit(200),
    traerTodo((desde, hasta) =>
      supabase
        .from("ventas")
        .select("turno_id, lugar_id, cajero_id, anulada_por, vendida_en")
        .eq("anulada", true)
        .gte("vendida_en", desdeISO)
        .order("id")
        .range(desde, hasta),
    ),
  ])
  if (cierres.error) throw cierres.error
  const avisos = juntarAvisos(cierres.data, cambiadas, yo)
  if (avisos.length === 0) return []
  const { data, error } = await supabase.from("turnos").select("id, nombre, eventos(nombre)").in("id", avisos.map((a) => a.turno_id))
  if (error) throw error
  const nombres = new Map(data.map((t) => [t.id, `${t.eventos?.nombre ?? "Evento"} · ${t.nombre}`]))
  return avisos.map((a) => ({ ...a, turno: nombres.get(a.turno_id) ?? "un turno" }))
}
