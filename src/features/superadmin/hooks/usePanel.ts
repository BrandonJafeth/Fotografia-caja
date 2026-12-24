import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { inicioDelDia } from "@/shared/lib/formato"
import { avisosPlata, ventasDesde } from "../services/panel.service"

export const panelKeys = {
  // empieza con "ventas" para que sync.ts lo refresque al subir ventas
  hoy: (desdeISO: string) => ["ventas", "panel", desdeISO] as const,
  avisos: (desdeISO: string, yo: string | null) => ["ventas", "avisos", desdeISO, yo] as const,
}

export function useVentasDesde(desdeISO: string) {
  return useQuery({
    queryKey: panelKeys.hoy(desdeISO),
    queryFn: () => ventasDesde(desdeISO),
    refetchInterval: 60_000,
  })
}

const DIAS_AVISOS = 7

/** Faltantes de caja y cambios raros de la última semana (el Resumen los muestra en "Para revisar"). */
export function useAvisosPlata() {
  const yo = useSesionStore((s) => s.perfil?.id ?? null)
  const [desde] = useState(() => new Date(inicioDelDia().getTime() - DIAS_AVISOS * 86_400_000).toISOString())
  return useQuery({
    queryKey: panelKeys.avisos(desde, yo),
    queryFn: () => avisosPlata(desde, yo),
    refetchInterval: 5 * 60_000,
    staleTime: 60_000,
  })
}
