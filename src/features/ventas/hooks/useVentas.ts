import { useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import type { OpVenta } from "@/shared/offline/outbox"
import type { MetodoPago } from "@/shared/types/database.types"
import { anularVenta, listarMisVentasDesde, listarVentasTurno, type VentaServidor } from "../services/ventas.service"

export const ventaKeys = {
  all: ["ventas"] as const,
  turno: (turnoId: string | null) => [...ventaKeys.all, "turno", turnoId] as const,
  mias: (cajeroId: string | null, desde: string) => [...ventaKeys.all, "mias", cajeroId, desde] as const,
}

export type EstadoVenta = "subida" | "pendiente" | "error"

export interface VentaVista {
  id: string
  turno_id: string
  cantidad: number
  total: number
  metodo: MetodoPago
  vendida_en: string
  anulada: boolean
  motivo_anulacion: string | null
  estado: EstadoVenta
  error?: string
}

export interface Totales {
  ventas: number
  fotos: number
  total: number
  efectivo: number
  sinpe: number
  pendientes: number
}

function deOp(op: OpVenta, estado: EstadoVenta): VentaVista {
  return {
    id: op.datos.id,
    turno_id: op.datos.turno_id,
    cantidad: op.datos.cantidad,
    total: op.extra.total,
    metodo: op.datos.metodo,
    vendida_en: op.datos.vendida_en,
    anulada: false,
    motivo_anulacion: null,
    estado,
    error: op.error,
  }
}

/** Une lo del servidor con lo que está en la cola local (sin duplicar por id). */
export function unirVentas(
  servidor: VentaServidor[],
  pendientes: OpVenta[],
  errores: OpVenta[],
  filtro: (op: OpVenta) => boolean,
): VentaVista[] {
  const ids = new Set(servidor.map((v) => v.id))
  const locales = [
    ...pendientes.filter(filtro).map((o) => deOp(o, "pendiente")),
    ...errores.filter(filtro).map((o) => deOp(o, "error")),
  ].filter((v) => !ids.has(v.id))
  const remotas: VentaVista[] = servidor.map((v) => ({ ...v, estado: "subida" }))
  return [...locales, ...remotas].sort((a, b) => b.vendida_en.localeCompare(a.vendida_en))
}

export function calcularTotales(ventas: VentaVista[]): Totales {
  const t: Totales = { ventas: 0, fotos: 0, total: 0, efectivo: 0, sinpe: 0, pendientes: 0 }
  for (const v of ventas) {
    if (v.anulada || v.estado === "error") continue
    t.ventas++
    t.fotos += v.cantidad
    t.total += v.total
    if (v.metodo === "efectivo") t.efectivo += v.total
    else t.sinpe += v.total
    if (v.estado === "pendiente") t.pendientes++
  }
  return t
}

function useOpsVenta() {
  const pendientes = useOutboxStore((s) => s.pendientes)
  const errores = useOutboxStore((s) => s.errores)
  return useMemo(
    () => ({
      pendientes: pendientes.filter((o): o is OpVenta => o.tipo === "venta"),
      errores: errores.filter((o): o is OpVenta => o.tipo === "venta"),
    }),
    [pendientes, errores],
  )
}

export function useVentasTurno(turnoId: string | null) {
  const q = useQuery({
    queryKey: ventaKeys.turno(turnoId),
    queryFn: () => listarVentasTurno(turnoId!),
    enabled: !!turnoId,
    staleTime: 15_000,
  })
  const ops = useOpsVenta()
  const ventas = useMemo(
    () => unirVentas(q.data ?? [], ops.pendientes, ops.errores, (o) => o.datos.turno_id === turnoId),
    [q.data, ops, turnoId],
  )
  return { ...q, ventas, totales: useMemo(() => calcularTotales(ventas), [ventas]) }
}

export function useMisVentas(cajeroId: string | null, desdeISO: string) {
  const q = useQuery({
    queryKey: ventaKeys.mias(cajeroId, desdeISO),
    queryFn: () => listarMisVentasDesde(cajeroId!, desdeISO),
    enabled: !!cajeroId,
    staleTime: 15_000,
  })
  const ops = useOpsVenta()
  const ventas = useMemo(
    () =>
      unirVentas(
        q.data ?? [],
        ops.pendientes,
        ops.errores,
        (o) => o.usuario_id === cajeroId && o.datos.vendida_en >= desdeISO,
      ),
    [q.data, ops, cajeroId, desdeISO],
  )
  return { ...q, ventas, totales: useMemo(() => calcularTotales(ventas), [ventas]) }
}

export function useAnularVenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; motivo: string }) => anularVenta(v.id, v.motivo),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ventaKeys.all }),
        qc.invalidateQueries({ queryKey: ["corte"] }),
        qc.invalidateQueries({ queryKey: ["reporte"] }),
        qc.invalidateQueries({ queryKey: ["inicio"] }),
      ]),
  })
}
