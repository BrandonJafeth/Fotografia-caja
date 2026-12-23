import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { actualizarAcceso, cambiarActivo, crearAcceso, listarEncargados, listarPerfiles, nuevoPin, type CambioAcceso } from "../services/accesos.service"

export const accesoKeys = {
  all: ["perfiles"] as const,
  list: (lugarId: string | null) => [...accesoKeys.all, lugarId ?? "todos"] as const,
}

export function usePerfiles(lugarId: string | null) {
  return useQuery({ queryKey: accesoKeys.list(lugarId), queryFn: () => listarPerfiles(lugarId) })
}

export function useEncargados() {
  return useQuery({ queryKey: [...accesoKeys.all, "encargados"], queryFn: listarEncargados })
}

export function useCrearAcceso() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: crearAcceso, onSuccess: () => qc.invalidateQueries({ queryKey: accesoKeys.all }) })
}

export function useCambiarActivo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; activo: boolean }) => cambiarActivo(v.id, v.activo),
    onSuccess: () => qc.invalidateQueries({ queryKey: accesoKeys.all }),
  })
}

export function useActualizarAcceso() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; cambio: CambioAcceso }) => actualizarAcceso(v.id, v.cambio),
    onSuccess: () => qc.invalidateQueries({ queryKey: accesoKeys.all }),
  })
}

export function useNuevoPin() {
  return useMutation({ mutationFn: nuevoPin })
}
