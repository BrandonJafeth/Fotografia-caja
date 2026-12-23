import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  actualizarLugar,
  atenderLugar,
  crearLugar,
  guardarPaquetes,
  listarLugares,
  listarPaquetes,
} from "../services/lugares.service"
import type { PaquetePrecio } from "@/features/precios/calcularPrecio"
import { cambiosPaquetes } from "../listaPrecios"
import type { TablesInsert } from "@/shared/types/database.types"

export const lugarKeys = {
  all: ["lugares"] as const,
  lists: () => [...lugarKeys.all, "list"] as const,
  paquetes: (lugarId: string | null) => [...lugarKeys.all, "paquetes", lugarId ?? "todos"] as const,
}

export function useLugares(enabled = true) {
  return useQuery({ queryKey: lugarKeys.lists(), queryFn: listarLugares, enabled })
}

export function usePaquetes(lugarId: string | null, enabled = true) {
  return useQuery({
    queryKey: lugarKeys.paquetes(lugarId),
    queryFn: () => listarPaquetes(lugarId),
    enabled,
  })
}

export function useAtenderLugar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; perfilId: string | null }) => atenderLugar(v.id, v.perfilId),
    onSuccess: () => qc.invalidateQueries({ queryKey: lugarKeys.all }),
  })
}

/** Guarda el lugar y su lista de precios. `paquetesFallaron` = el lugar sí quedó, la lista no. */
export function useGuardarLugar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { id?: string; datos: TablesInsert<"lugares">; lista: PaquetePrecio[] }) => {
      const lugar = v.id ? await actualizarLugar(v.id, v.datos) : await crearLugar(v.datos)
      try {
        // se compara con lo que hay en el servidor: a un lugar nuevo la base ya le pone 1, 2, 3 y 4 fotos
        await guardarPaquetes(lugar.id, cambiosPaquetes(await listarPaquetes(lugar.id), v.lista))
        return { lugar, paquetesFallaron: false }
      } catch {
        return { lugar, paquetesFallaron: true }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: lugarKeys.all }),
  })
}
