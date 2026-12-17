import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { cerrarCaja, guardarNotaCierre, listarCierres, reabrirCierre } from "../services/caja.service"

export const cajaKeys = {
  all: ["cierres-caja"] as const,
  turnos: (ids: string[]) => [...cajaKeys.all, [...ids].sort().join(",")] as const,
}

export function useCierres(turnoIds: string[]) {
  return useQuery({
    queryKey: cajaKeys.turnos(turnoIds),
    queryFn: () => listarCierres(turnoIds),
    enabled: turnoIds.length > 0,
    retry: false,
  })
}

function useInvalidar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: cajaKeys.all })
}

export function useCerrarCaja() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: cerrarCaja, onSuccess: invalidar })
}

export function useNotaCierre() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: guardarNotaCierre, onSuccess: invalidar })
}

export function useReabrirCierre() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: reabrirCierre, onSuccess: invalidar })
}
