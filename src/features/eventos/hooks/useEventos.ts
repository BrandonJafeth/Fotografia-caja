import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  actualizarEvento,
  cerrarEvento,
  crearEvento,
  crearTurno,
  listarEventos,
  listarTurnosAbiertos,
  listarTurnosRecientes,
} from "../services/eventos.service"

export const turnoKeys = {
  all: ["turnos"] as const,
  abiertos: (lugarId: string | null) => [...turnoKeys.all, "abiertos", lugarId ?? "todos"] as const,
  recientes: (lugarId: string | null) => [...turnoKeys.all, "recientes", lugarId ?? "todos"] as const,
}

export const eventoKeys = {
  all: ["eventos"] as const,
  list: (lugarId: string | null) => [...eventoKeys.all, "list", lugarId ?? "todos"] as const,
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
    mutationFn: (v: { id: string; nombre: string; fecha: string }) => actualizarEvento(v.id, { nombre: v.nombre, fecha: v.fecha }),
    onSuccess: invalidar,
  })
}

export function useCerrarEvento() {
  const invalidar = useInvalidarEventos()
  return useMutation({ mutationFn: (v: { id: string; cerrado: boolean }) => cerrarEvento(v.id, v.cerrado), onSuccess: invalidar })
}

export function useCrearTurno() {
  const invalidar = useInvalidarEventos()
  return useMutation({ mutationFn: crearTurno, onSuccess: invalidar })
}
