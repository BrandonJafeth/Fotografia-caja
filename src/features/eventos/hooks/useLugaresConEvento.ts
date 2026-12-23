import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { lugaresConEvento } from "@/shared/components/layout/lugaresALaVista"
import { hoyISO } from "@/shared/lib/formato"
import { listarEventosAbiertos } from "../services/eventos.service"
import { eventoKeys, useTurnosAbiertos } from "./useEventos"

/** Super admin: lugares con evento abierto, en orden de trabajo, y cuáles están vendiendo ahora. */
export function useLugaresConEvento(enabled = true) {
  const { data: lugares } = useLugares(enabled)
  const { data: turnos } = useTurnosAbiertos(null)
  const { data: eventos } = useQuery({ queryKey: eventoKeys.abiertos(), queryFn: listarEventosAbiertos, staleTime: 30_000, enabled })
  return useMemo(
    () => ({
      conEvento: lugaresConEvento(lugares ?? [], eventos ?? [], turnos ?? [], hoyISO()),
      vendiendo: new Set((turnos ?? []).map((t) => t.lugar_id)),
    }),
    [lugares, eventos, turnos],
  )
}
