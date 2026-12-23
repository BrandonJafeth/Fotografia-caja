import { supabase } from "@/shared/lib/supabase"
import { traerTodo } from "@/shared/lib/traerTodo"
import type { Evento, Turno } from "@/shared/types/database.types"

export type TurnoConEvento = Turno & {
  eventos: Pick<Evento, "id" | "nombre" | "fecha" | "cerrado"> | null
  lugares: { nombre: string } | null
}

export type EventoConTurnos = Evento & {
  turnos: Turno[]
  lugares: { nombre: string } | null
}

const SELECT_TURNO = "*, eventos(id, nombre, fecha, cerrado), lugares(nombre)"

export async function listarTurnosAbiertos(lugarId: string | null): Promise<TurnoConEvento[]> {
  let q = supabase.from("turnos").select(SELECT_TURNO).eq("estado", "abierto").order("abierto_en", { ascending: false })
  if (lugarId) q = q.eq("lugar_id", lugarId)
  const { data, error } = await q
  if (error) throw error
  return data as TurnoConEvento[]
}

/** Todos los abiertos + los últimos `limite`: con muchos lugares, uno abierto podría no estar entre los últimos. */
export async function listarTurnosRecientes(lugarId: string | null, limite = 30): Promise<TurnoConEvento[]> {
  const [abiertos, ultimos] = await Promise.all([listarTurnosAbiertos(lugarId), listarUltimosTurnos(lugarId, limite)])
  const ids = new Set(abiertos.map((t) => t.id))
  return [...abiertos, ...ultimos.filter((t) => !ids.has(t.id))]
}

async function listarUltimosTurnos(lugarId: string | null, limite: number): Promise<TurnoConEvento[]> {
  let q = supabase.from("turnos").select(SELECT_TURNO).order("abierto_en", { ascending: false }).limit(limite)
  if (lugarId) q = q.eq("lugar_id", lugarId)
  const { data, error } = await q
  if (error) throw error
  return data as TurnoConEvento[]
}

export async function obtenerTurno(id: string): Promise<TurnoConEvento | null> {
  const { data, error } = await supabase.from("turnos").select(SELECT_TURNO).eq("id", id).maybeSingle()
  if (error) throw error
  return data as TurnoConEvento | null
}

export async function listarTurnosDeEvento(eventoId: string): Promise<TurnoConEvento[]> {
  const { data, error } = await supabase.from("turnos").select(SELECT_TURNO).eq("evento_id", eventoId).order("abierto_en")
  if (error) throw error
  return data as TurnoConEvento[]
}

export async function obtenerEvento(id: string): Promise<EventoConTurnos | null> {
  const { data, error } = await supabase.from("eventos").select("*, turnos(*), lugares(nombre)").eq("id", id).maybeSingle()
  if (error) throw error
  return data as EventoConTurnos | null
}

export const MENSAJE_FALTA_SQL_MOVER = "Falta correr 005_seguridad_y_super_admin.sql en Supabase para poder cambiar un evento de lugar"

/** Pasa el evento con turnos, ventas, gastos y cierres a otro lugar (y los accesos elegidos). */
export async function moverEvento(v: { eventoId: string; lugarId: string; perfiles: string[] }) {
  const { error } = await supabase.rpc("mover_evento", { p_evento: v.eventoId, p_lugar: v.lugarId, p_perfiles: v.perfiles })
  if (!error) return
  if (error.code === "PGRST202" || /could not find the function/i.test(error.message)) throw new Error(MENSAJE_FALTA_SQL_MOVER)
  throw error
}

/** Solo lugar y fecha de cada evento abierto (para la barra de lugares y el Resumen). */
export function listarEventosAbiertos(): Promise<Pick<Evento, "id" | "lugar_id" | "fecha">[]> {
  return traerTodo((desde, hasta) => supabase.from("eventos").select("id, lugar_id, fecha").eq("cerrado", false).order("id").range(desde, hasta))
}

/** Eventos cerrados que se traen de una vez; los más viejos se piden aparte. */
export const CERRADOS_POR_TANDA = 30

/** Todos los abiertos + los últimos `cerrados` cerrados, del más nuevo al más viejo. */
export async function listarEventos(lugarId: string | null, cerrados = CERRADOS_POR_TANDA): Promise<EventoConTurnos[]> {
  const pedir = (cerrado: boolean) => {
    const q = supabase
      .from("eventos")
      .select("*, turnos(*), lugares(nombre)")
      .eq("cerrado", cerrado)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
    return lugarId ? q.eq("lugar_id", lugarId) : q
  }
  const [abiertos, viejos] = await Promise.all([
    traerTodo<unknown>((desde, hasta) => pedir(false).range(desde, hasta)),
    pedir(true).limit(cerrados),
  ])
  if (viejos.error) throw viejos.error
  const todos = [...abiertos, ...viejos.data] as EventoConTurnos[]
  todos.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_en.localeCompare(a.creado_en))
  return todos.map((e) => ({
    ...e,
    turnos: [...e.turnos].sort((a, b) => a.abierto_en.localeCompare(b.abierto_en)),
  }))
}

export const MENSAJE_FALTA_SQL_ESTIMADO = "Falta correr 006_estimado_de_papel.sql en Supabase para guardar el estimado de papel"

/** Opcionales (006): se mandan solo los que cambiaron, ver soloCambios(). */
export type DatosEstimado = Partial<
  Pick<Evento, "tipo" | "personas" | "personas_exacto" | "compran_de_10" | "fotos_por_persona" | "personas_reales" | "papel_agotado">
>

function errorDeEvento(error: { code?: string }) {
  return error.code === "PGRST204" ? new Error(MENSAJE_FALTA_SQL_ESTIMADO) : error
}

export async function crearEvento(v: { lugar_id: string; nombre: string; fecha: string } & DatosEstimado): Promise<Evento> {
  const { data, error } = await supabase.from("eventos").insert(v).select().single()
  if (error) throw errorDeEvento(error)
  return data
}

export async function actualizarEvento(id: string, v: { nombre: string; fecha: string } & DatosEstimado) {
  const { error } = await supabase.from("eventos").update(v).eq("id", id)
  if (error) throw errorDeEvento(error)
}

export async function cerrarEvento(id: string, cerrado = true, datos: DatosEstimado = {}) {
  const { error } = await supabase.from("eventos").update({ cerrado, ...datos }).eq("id", id)
  if (error) throw errorDeEvento(error)
}

export async function crearTurno(v: { evento_id: string; nombre: string }): Promise<Turno> {
  const { data, error } = await supabase.from("turnos").insert(v).select().single()
  if (error) throw error
  return data
}
