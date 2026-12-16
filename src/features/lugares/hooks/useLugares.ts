import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  actualizarLugar,
  crearLugar,
  guardarPaquete,
  listarLugares,
  listarPaquetes,
} from "../services/lugares.service"
import type { TablesInsert, TablesUpdate } from "@/shared/types/database.types"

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

export function useGuardarLugar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id?: string; datos: TablesInsert<"lugares"> | TablesUpdate<"lugares"> }) =>
      v.id ? actualizarLugar(v.id, v.datos) : crearLugar(v.datos as TablesInsert<"lugares">),
    onSuccess: () => qc.invalidateQueries({ queryKey: lugarKeys.all }),
  })
}

export function useGuardarPaquete() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: guardarPaquete,
    onSuccess: () => qc.invalidateQueries({ queryKey: lugarKeys.all }),
  })
}
