import { supabase } from "@/shared/lib/supabase"
import { outbox, nuevoId } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import type { MetodoPago } from "@/shared/types/database.types"
import type { ResultadoCambioLocal } from "@/shared/offline/outbox"
import type { VentaServidor, VentaVista } from "../unirVentas"

export type { VentaServidor } from "../unirVentas"

const CAMPOS = "id, turno_id, lugar_id, cantidad, total, metodo, vendida_en, anulada, motivo_anulacion, cajero_id"

export async function listarVentasTurno(turnoId: string): Promise<VentaServidor[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select(CAMPOS)
    .eq("turno_id", turnoId)
    .order("vendida_en", { ascending: false })
  if (error) throw error
  return data
}

export async function listarMisVentasDesde(cajeroId: string, desdeISO: string): Promise<VentaServidor[]> {
  const { data, error } = await supabase
    .from("ventas")
    .select(CAMPOS)
    .eq("cajero_id", cajeroId)
    .gte("vendida_en", desdeISO)
    .order("vendida_en", { ascending: false })
  if (error) throw error
  return data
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
 * El servidor recalcula total, lugar y cajero; `total` aquí es solo para mostrar.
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
    datos: { id, turno_id: v.turnoId, cantidad: v.cantidad, metodo: v.metodo, vendida_en: new Date().toISOString() },
    extra: { lugar_id: v.lugarId, total: v.total },
  })
  void sincronizarAhora()
  return id
}

export interface CambioVenta {
  cantidad: number
  metodo: MetodoPago
  /** solo para mostrar; el servidor recalcula */
  total: number
}

/** Venta que todavía no subió: se cambia en la cola de este teléfono. */
export async function editarVentaLocal(id: string, cambio: CambioVenta): Promise<ResultadoCambioLocal> {
  const r = await outbox.editarVenta(id, cambio)
  if (r === "ok") void sincronizarAhora()
  return r
}

export function borrarVentaLocal(id: string): Promise<ResultadoCambioLocal> {
  return outbox.quitarVenta(id)
}

/**
 * Venta ya subida: se manda una corrección por la cola (sirve sin señal).
 * El servidor anula la vieja y crea una nueva con lo correcto; cantidad 0 = solo anular.
 */
export async function corregirVentaSubida(v: {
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
