import { supabase } from "@/shared/lib/supabase"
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

export async function listarTurnosRecientes(lugarId: string | null, limite = 30): Promise<TurnoConEvento[]> {
  let q = supabase.from("turnos").select(SELECT_TURNO).order("abierto_en", { ascending: false }).limit(limite)
  if (lugarId) q = q.eq("lugar_id", lugarId)
  const { data, error } = await q
  if (error) throw error
  return data as TurnoConEvento[]
}

export async function listarEventos(lugarId: string | null, limite = 30): Promise<EventoConTurnos[]> {
  let q = supabase
    .from("eventos")
    .select("*, turnos(*), lugares(nombre)")
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(limite)
  if (lugarId) q = q.eq("lugar_id", lugarId)
  const { data, error } = await q
  if (error) throw error
  return (data as EventoConTurnos[]).map((e) => ({
    ...e,
    turnos: [...e.turnos].sort((a, b) => a.abierto_en.localeCompare(b.abierto_en)),
  }))
}

export async function crearEvento(v: { lugar_id: string; nombre: string; fecha: string }): Promise<Evento> {
  const { data, error } = await supabase.from("eventos").insert(v).select().single()
  if (error) throw error
  return data
}

export async function actualizarEvento(id: string, v: { nombre: string; fecha: string }) {
  const { error } = await supabase.from("eventos").update(v).eq("id", id)
  if (error) throw error
}

export async function cerrarEvento(id: string, cerrado = true) {
  const { error } = await supabase.from("eventos").update({ cerrado }).eq("id", id)
  if (error) throw error
}

export async function crearTurno(v: { evento_id: string; nombre: string }): Promise<Turno> {
  const { data, error } = await supabase.from("turnos").insert(v).select().single()
  if (error) throw error
  return data
}
