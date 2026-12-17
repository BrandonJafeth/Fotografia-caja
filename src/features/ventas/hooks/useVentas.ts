import { useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import type { OpCorreccion, OpVenta } from "@/shared/offline/outbox"
import { anularVenta, listarMisVentasDesde, listarVentasTurno } from "../services/ventas.service"
import { calcularTotales, unirVentas } from "../unirVentas"

export type { EstadoVenta, Totales, VentaVista } from "../unirVentas"

export const ventaKeys = {
  all: ["ventas"] as const,
  turno: (turnoId: string | null) => [...ventaKeys.all, "turno", turnoId] as const,
  mias: (cajeroId: string | null, desde: string) => [...ventaKeys.all, "mias", cajeroId, desde] as const,
}

function useOpsVenta() {
  const pendientes = useOutboxStore((s) => s.pendientes)
  const errores = useOutboxStore((s) => s.errores)
  return useMemo(
    () => ({
      pendientes: pendientes.filter((o): o is OpVenta => o.tipo === "venta"),
      errores: errores.filter((o): o is OpVenta => o.tipo === "venta"),
      correcciones: pendientes.filter((o): o is OpCorreccion => o.tipo === "correccion"),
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
    () => unirVentas(q.data ?? [], ops.pendientes, ops.errores, (o) => o.turno_id === turnoId, ops.correcciones),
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
        (o) => o.usuario_id === cajeroId && o.vendida_en >= desdeISO,
        ops.correcciones,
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
