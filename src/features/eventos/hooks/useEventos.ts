import { useMemo } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  actualizarEvento,
  CERRADOS_POR_TANDA,
  cerrarEvento,
  crearEvento,
  crearTurno,
  listarEventos,
  listarTurnosAbiertos,
  listarTurnosDeEvento,
  listarTurnosRecientes,
  moverEvento,
  obtenerEvento,
  obtenerTurno,
  type DatosEstimado,
} from "../services/eventos.service"

export const turnoKeys = {
  all: ["turnos"] as const,
  abiertos: (lugarId: string | null) => [...turnoKeys.all, "abiertos", lugarId ?? "todos"] as const,
  recientes: (lugarId: string | null) => [...turnoKeys.all, "recientes", lugarId ?? "todos"] as const,
  uno: (id: string | null) => [...turnoKeys.all, "uno", id] as const,
  evento: (eventoId: string) => [...turnoKeys.all, "evento", eventoId] as const,
}

export const eventoKeys = {
  all: ["eventos"] as const,
  list: (lugarId: string | null) => [...eventoKeys.all, "list", lugarId ?? "todos"] as const,
  abiertos: () => [...eventoKeys.all, "abiertos"] as const,
  uno: (id: string | null) => [...eventoKeys.all, "uno", id] as const,
}

export function useTurnosAbiertos(lugarId: string | null) {
  return useQuery({
    queryKey: turnoKeys.abiertos(lugarId),
    queryFn: () => listarTurnosAbiertos(lugarId),
    staleTime: 30_000,
  })
}

export function useTurnosRecientes(lugarId: string | null) {
  return useQuery({ queryKey: turnoKeys.recientes(lugarId), queryFn: () => listarTurnosRecientes(lugarId) })
}

export function useEventos(lugarId: string | null) {
  return useQuery({ queryKey: eventoKeys.list(lugarId), queryFn: () => listarEventos(lugarId), staleTime: 30_000 })
}

/** Más cerrados que los de siempre (botón "Ver más viejos" de Eventos). */
export function useEventosHasta(lugarId: string | null, cerrados: number) {
  return useQuery({
    // con la tanda normal comparte la caché de useEventos
    queryKey: cerrados === CERRADOS_POR_TANDA ? eventoKeys.list(lugarId) : [...eventoKeys.list(lugarId), cerrados],
    queryFn: () => listarEventos(lugarId, cerrados),
    staleTime: 30_000,
    // al pedir más viejos la lista no parpadea; al cambiar de lugar sí se vacía (no mostrar los de otro)
    placeholderData: (previa, q) => (q?.queryKey[2] === (lugarId ?? "todos") ? keepPreviousData(previa) : undefined),
  })
}

export function useTurnosDeEvento(eventoId: string) {
  return useQuery({ queryKey: turnoKeys.evento(eventoId), queryFn: () => listarTurnosDeEvento(eventoId), staleTime: 30_000 })
}

/**
 * Turnos recientes + el elegido aunque sea viejo (se llega desde un reporte).
 * Sin esto, un turno que no está entre los recientes mostraría los datos de otro.
 */
export function useTurnosConElegido(lugarId: string | null, elegido: string | null) {
  const q = useTurnosRecientes(lugarId)
  const falta = !!elegido && !!q.data && !q.data.some((t) => t.id === elegido)
  const uno = useQuery({ queryKey: turnoKeys.uno(elegido), queryFn: () => obtenerTurno(elegido!), enabled: falta })
  const extra = falta && uno.data && (!lugarId || uno.data.lugar_id === lugarId) ? uno.data : null
  const turnos = useMemo(() => (extra ? [extra, ...(q.data ?? [])] : (q.data ?? [])), [extra, q.data])
  return { turnos, isLoading: q.isLoading || (falta && uno.isLoading) }
}

/** Igual que useTurnosConElegido, para eventos. */
export function useEventosConElegido(lugarId: string | null, elegido: string | null) {
  const q = useEventos(lugarId)
  const falta = !!elegido && !!q.data && !q.data.some((e) => e.id === elegido)
  const uno = useQuery({ queryKey: eventoKeys.uno(elegido), queryFn: () => obtenerEvento(elegido!), enabled: falta })
  const extra = falta && uno.data && (!lugarId || uno.data.lugar_id === lugarId) ? uno.data : null
  const eventos = useMemo(() => (extra ? [extra, ...(q.data ?? [])] : (q.data ?? [])), [extra, q.data])
  return { eventos, isLoading: q.isLoading || (falta && uno.isLoading) }
}

/** Cambia de lugar casi todo (turnos, ventas, gastos, accesos): se refresca todo. */
export function useMoverEvento() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: moverEvento, onSuccess: () => qc.invalidateQueries() })
}

function useInvalidarEventos() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: eventoKeys.all }),
      qc.invalidateQueries({ queryKey: turnoKeys.all }),
      qc.invalidateQueries({ queryKey: ["inicio"] }),
      qc.invalidateQueries({ queryKey: ["reporte"] }),
    ])
}

export function useCrearEvento() {
  const invalidar = useInvalidarEventos()
  return useMutation({ mutationFn: crearEvento, onSuccess: invalidar })
}

export function useActualizarEvento() {
  const invalidar = useInvalidarEventos()
  return useMutation({
    mutationFn: ({ id, ...v }: { id: string; nombre: string; fecha: string } & DatosEstimado) => actualizarEvento(id, v),
    onSuccess: invalidar,
  })
}

export function useCerrarEvento() {
  const invalidar = useInvalidarEventos()
  return useMutation({ mutationFn: (v: { id: string; cerrado: boolean; datos?: DatosEstimado }) => cerrarEvento(v.id, v.cerrado, v.datos), onSuccess: invalidar })
}

export function useCrearTurno() {
  const invalidar = useInvalidarEventos()
  return useMutation({ mutationFn: crearTurno, onSuccess: invalidar })
}
