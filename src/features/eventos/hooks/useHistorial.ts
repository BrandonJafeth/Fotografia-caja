import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { listarEventosPasados } from "../services/estimado.service"
import { desperdicioReal } from "../utils/estimado"
import { eventoKeys } from "./useEventos"

/** Eventos cerrados en los que se anotó cuánta gente llegó: de ahí sale lo que la app sugiere. */
export function useHistorial() {
  const { data } = useQuery({ queryKey: [...eventoKeys.all, "historial"], queryFn: listarEventosPasados })
  return useMemo(() => ({ pasados: data ?? [], desperdicio: desperdicioReal(data ?? []) }), [data])
}
