import { supabase } from "@/shared/lib/supabase"
import { outbox, nuevoId } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import type { MetodoPago, Venta } from "@/shared/types/database.types"

export type VentaServidor = Pick<
  Venta,
  "id" | "turno_id" | "lugar_id" | "cantidad" | "total" | "metodo" | "vendida_en" | "anulada" | "motivo_anulacion" | "cajero_id"
>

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
