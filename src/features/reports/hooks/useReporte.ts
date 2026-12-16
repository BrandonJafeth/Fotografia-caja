import { useQuery } from "@tanstack/react-query"
import { reporteEventos } from "../services/reportes.service"

export const reporteKeys = {
  all: ["reporte"] as const,
  rango: (desde: string | null, hasta: string | null, lugarId: string | null) =>
    [...reporteKeys.all, { desde, hasta, lugarId }] as const,
}

export function useReporte(desde: string | null, hasta: string | null, lugarId: string | null, enabled = true) {
  return useQuery({
    queryKey: reporteKeys.rango(desde, hasta, lugarId),
    queryFn: () => reporteEventos(desde, hasta, lugarId),
    enabled,
  })
}
