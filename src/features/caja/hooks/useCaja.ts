import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CierreCaja } from "@/shared/types/database.types"
import { conCierre } from "../cajaCerrada"
import { cerrarCaja, guardarNotaCierre, listarCierres, reabrirCierre } from "../services/caja.service"

export const cajaKeys = {
  all: ["cierres-caja"] as const,
  turnos: (ids: string[]) => [...cajaKeys.all, [...ids].sort().join(",")] as const,
}

/** Siempre se vuelve a preguntar: la caja la puede cerrar o abrir otra persona desde otro teléfono. */
export function useCierres(turnoIds: string[], refetchInterval: number | false = false) {
  return useQuery({
    queryKey: cajaKeys.turnos(turnoIds),
    queryFn: () => listarCierres(turnoIds),
    enabled: turnoIds.length > 0,
    retry: false,
    staleTime: 0,
    refetchInterval,
  })
}

function useInvalidar() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: cajaKeys.all })
}

export function useCerrarCaja() {
  const qc = useQueryClient()
  const invalidar = useInvalidar()
  return useMutation({
    mutationFn: cerrarCaja,
    onSuccess: (cierre) => {
      // Se anota ya en el teléfono: Vender queda bloqueado aunque se vaya la señal justo después
      const clave = cajaKeys.turnos([cierre.turno_id])
      qc.setQueryData<CierreCaja[]>(clave, (lista) => conCierre(lista ?? [], cierre))
      return invalidar()
    },
  })
}

export function useNotaCierre() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: guardarNotaCierre, onSuccess: invalidar })
}

export function useReabrirCierre() {
  const invalidar = useInvalidar()
  return useMutation({ mutationFn: reabrirCierre, onSuccess: invalidar })
}
