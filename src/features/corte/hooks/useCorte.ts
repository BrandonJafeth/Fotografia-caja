import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { obtenerEstadoCorte, registrarCorte } from "../services/corte.service"

export const corteKeys = {
  all: ["corte"] as const,
  turno: (turnoId: string | null) => [...corteKeys.all, turnoId] as const,
}

export function useEstadoCorte(turnoId: string | null) {
  return useQuery({
    queryKey: corteKeys.turno(turnoId),
    queryFn: () => obtenerEstadoCorte(turnoId!),
    enabled: !!turnoId,
    staleTime: 15_000,
  })
}

export function useRegistrarCorte() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: registrarCorte,
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: corteKeys.all }),
        qc.invalidateQueries({ queryKey: ["turnos"] }),
        qc.invalidateQueries({ queryKey: ["eventos"] }),
        qc.invalidateQueries({ queryKey: ["inicio"] }),
      ]),
  })
}
