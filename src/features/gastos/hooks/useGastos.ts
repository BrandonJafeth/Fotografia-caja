import { useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import type { OpGasto } from "@/shared/offline/outbox"
import { agregarGasto, borrarGasto, editarGasto, listarGastos } from "../services/gastos.service"

export const gastoKeys = {
  all: ["gastos"] as const,
  evento: (eventoId: string | null) => [...gastoKeys.all, eventoId] as const,
}

export interface GastoVista {
  id: string
  concepto: string
  monto: number
  creado_en: string
  estado: "subido" | "pendiente" | "error"
  error?: string
}

export function useGastos(eventoId: string | null) {
  const q = useQuery({
    queryKey: gastoKeys.evento(eventoId),
    queryFn: () => listarGastos(eventoId!),
    enabled: !!eventoId,
  })
  const pendientes = useOutboxStore((s) => s.pendientes)
  const errores = useOutboxStore((s) => s.errores)
  const gastos = useMemo<GastoVista[]>(() => {
    const ids = new Set((q.data ?? []).map((g) => g.id))
    const local = (ops: typeof pendientes, estado: "pendiente" | "error") =>
      ops
        .filter((o): o is OpGasto => o.tipo === "gasto" && o.datos.evento_id === eventoId && !ids.has(o.id))
        .map((o) => ({ id: o.id, concepto: o.datos.concepto, monto: o.datos.monto, creado_en: o.creada_en, estado, error: o.error }))
    return [
      ...local(pendientes, "pendiente"),
      ...local(errores, "error"),
      ...(q.data ?? []).map((g) => ({ id: g.id, concepto: g.concepto, monto: g.monto, creado_en: g.creado_en, estado: "subido" as const })),
    ]
  }, [q.data, pendientes, errores, eventoId])
  const total = gastos.filter((g) => g.estado !== "error").reduce((s, g) => s + g.monto, 0)
  return { ...q, gastos, total }
}

function useInvalidarGastos() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: gastoKeys.all }),
      qc.invalidateQueries({ queryKey: ["reporte"] }),
      qc.invalidateQueries({ queryKey: ["inicio"] }),
    ])
}

export function useAgregarGasto() {
  const invalidar = useInvalidarGastos()
  return useMutation({ mutationFn: agregarGasto, onSuccess: invalidar })
}

export function useEditarGasto() {
  const invalidar = useInvalidarGastos()
  return useMutation({ mutationFn: editarGasto, onSuccess: invalidar })
}

export function useBorrarGasto() {
  const invalidar = useInvalidarGastos()
  return useMutation({ mutationFn: borrarGasto, onSuccess: invalidar })
}
