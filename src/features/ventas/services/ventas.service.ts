import { supabase } from "@/shared/lib/supabase"
import { traerTodo } from "@/shared/lib/traerTodo"
import { outbox, nuevoId } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import type { Bitacora, MetodoPago } from "@/shared/types/database.types"
import type { VentaServidor, VentaVista } from "../unirVentas"

export type { VentaServidor } from "../unirVentas"

const CAMPOS = "id, turno_id, lugar_id, cantidad, total, metodo, vendida_en, anulada, motivo_anulacion, cajero_id, anulada_por"

export async function listarVentasTurno(turnoId: string): Promise<VentaServidor[]> {
  return traerTodo((desde, hasta) =>
    supabase
      .from("ventas")
      .select(CAMPOS)
      .eq("turno_id", turnoId)
      .order("vendida_en", { ascending: false })
      .order("id")
      .range(desde, hasta),
  )
}

export async function listarMisVentasDesde(cajeroId: string, desdeISO: string): Promise<VentaServidor[]> {
  return traerTodo((desde, hasta) =>
    supabase
      .from("ventas")
      .select(CAMPOS)
      .eq("cajero_id", cajeroId)
      .gte("vendida_en", desdeISO)
      .order("vendida_en", { ascending: false })
      .order("id")
      .range(desde, hasta),
  )
}

/** Cambios de caja, papel y gastos de un turno (solo super admin; tabla del SQL 008). */
export async function listarBitacora(turnoId: string, eventoId: string): Promise<Bitacora[]> {
  const { data, error } = await supabase
    .from("bitacora")
    .select("*")
    .or(`turno_id.eq.${turnoId},and(turno_id.is.null,evento_id.eq.${eventoId})`)
    .order("creado_en", { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}

/** Ventas que un teléfono no pudo subir y nadie ha resuelto (SQL 009). La base filtra por lugar. */
export async function listarRechazadas() {
  const { data, error } = await supabase
    .from("ventas_rechazadas")
    .select("id, turno_id, cajero_id, cantidad, total, metodo, vendida_en, motivo, turnos(nombre, lugar_id, eventos(nombre))")
    .is("resuelta_en", null)
    .order("creado_en", { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}
export type Rechazada = Awaited<ReturnType<typeof listarRechazadas>>[number]

/** Aceptar la anota en su turno a nombre de quien la vendió. */
export async function resolverRechazada(v: { id: string; aceptar: boolean }) {
  const { error } = await supabase.rpc("resolver_rechazada", { p_id: v.id, p_aceptar: v.aceptar })
  if (error) throw error
}

export async function anularVenta(id: string, motivo: string) {
  const { data, error } = await supabase
    .from("ventas")
    .update({ anulada: true, motivo_anulacion: motivo })
    .eq("id", id)
    .select("id")
  if (error) throw error
  if (!data.length) throw new Error("No se pudo anular (sin permiso o la venta no existe)")
}

/**
 * Registra la venta en la cola local (funciona sin señal) y dispara la subida.
 * El servidor pone lugar y cajero, y el total: el precio vigente o `total` si fue un precio real reciente.
 */
export async function registrarVenta(v: {
  turnoId: string
  lugarId: string
  cantidad: number
  metodo: MetodoPago
  total: number
  usuarioId: string
}) {
  const id = nuevoId()
  await outbox.agregar({
    tipo: "venta",
    id,
    usuario_id: v.usuarioId,
    datos: { id, turno_id: v.turnoId, cantidad: v.cantidad, metodo: v.metodo, vendida_en: new Date().toISOString(), cobrado: v.total },
    extra: { lugar_id: v.lugarId, total: v.total },
  })
  void sincronizarAhora()
  return id
}

export interface CambioVenta {
  cantidad: number
  metodo: MetodoPago
  /** lo que mostró el teléfono; el servidor lo respeta si fue un precio real del lugar */
  total: number
}

/**
 * Corrige o anula una venta mandando una corrección por la cola (sirve sin señal).
 * Nunca se borra ni se edita en el sitio: el servidor anula la vieja (queda con el motivo)
 * y crea una nueva con lo correcto; cantidad 0 = solo anular.
 */
export async function corregirVenta(v: {
  venta: VentaVista
  cambio: CambioVenta
  motivo: string | null
  usuarioId: string
}) {
  const nueva = nuevoId()
  await outbox.agregar({
    tipo: "correccion",
    id: nuevoId(),
    usuario_id: v.usuarioId,
    datos: {
      p_venta: v.venta.id,
      p_nueva: nueva,
      p_cantidad: v.cambio.cantidad,
      p_metodo: v.cambio.metodo,
      p_motivo: v.motivo,
      ...(v.cambio.cantidad > 0 && { p_cobrado: v.cambio.total }),
    },
    extra: {
      lugar_id: v.venta.lugar_id,
      turno_id: v.venta.turno_id,
      vendida_en: v.venta.vendida_en,
      total: v.cambio.total,
      antes: { cantidad: v.venta.cantidad, total: v.venta.total, metodo: v.venta.metodo },
    },
  })
  void sincronizarAhora()
}
