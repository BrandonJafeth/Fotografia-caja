import { useQuery } from "@tanstack/react-query"
import { ventasDesde } from "../services/panel.service"

export const panelKeys = {
  // empieza con "ventas" para que sync.ts lo refresque al subir ventas
  hoy: (desdeISO: string) => ["ventas", "panel", desdeISO] as const,
}

export function useVentasDesde(desdeISO: string) {
  return useQuery({
    queryKey: panelKeys.hoy(desdeISO),
    queryFn: () => ventasDesde(desdeISO),
    refetchInterval: 60_000,
  })
}
