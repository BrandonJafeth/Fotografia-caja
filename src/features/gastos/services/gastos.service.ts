import { supabase } from "@/shared/lib/supabase"
import { outbox, nuevoId } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import type { Gasto } from "@/shared/types/database.types"

export async function listarGastos(eventoId: string): Promise<Gasto[]> {
  const { data, error } = await supabase
    .from("gastos")
    .select("*")
    .eq("evento_id", eventoId)
    .order("creado_en", { ascending: false })
  if (error) throw error
  return data
}

export async function borrarGasto(id: string) {
  const { error } = await supabase.from("gastos").delete().eq("id", id)
  if (error) throw error
}

/** Corregir un gasto ya subido (monto o concepto). Pasa directo: necesita señal, como borrar. */
export async function editarGasto(v: { id: string; concepto: string; monto: number }) {
  const { data, error } = await supabase.from("gastos").update({ concepto: v.concepto, monto: v.monto }).eq("id", v.id).select("id")
  if (error) throw error
  if (!data.length) throw new Error("Sin permiso para cambiar este gasto")
}

export async function agregarGasto(g: { eventoId: string; lugarId: string; concepto: string; monto: number; usuarioId: string }) {
  const id = nuevoId()
  await outbox.agregar({
    tipo: "gasto",
    id,
    usuario_id: g.usuarioId,
    datos: { id, evento_id: g.eventoId, concepto: g.concepto, monto: g.monto },
    extra: { lugar_id: g.lugarId },
  })
  void sincronizarAhora()
  return id
}
