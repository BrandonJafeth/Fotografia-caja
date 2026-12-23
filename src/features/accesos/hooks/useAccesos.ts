import { useCallback } from "react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { actualizarAcceso, cambiarActivo, crearAcceso, listarEncargados, listarNombres, listarPerfiles, nuevoPin, type CambioAcceso } from "../services/accesos.service"

export const accesoKeys = {
  all: ["perfiles"] as const,
  list: (lugarId: string | null) => [...accesoKeys.all, lugarId ?? "todos"] as const,
}

export function usePerfiles(lugarId: string | null) {
  return useQuery({ queryKey: accesoKeys.list(lugarId), queryFn: () => listarPerfiles(lugarId) })
}

/** De id a nombre, para mostrar quién vendió. La base no deja al encargado ver al super admin: sale "Otra persona". */
export function useNombres(ids: (string | null)[]) {
  const yo = useSesionStore((s) => s.perfil)
  const buscar = [...new Set(ids)].filter((id): id is string => !!id && id !== yo?.id).sort()
  const { data } = useQuery({
    queryKey: [...accesoKeys.all, "nombres", buscar.join(",")],
    queryFn: () => listarNombres(buscar),
    enabled: buscar.length > 0,
  })
  return useCallback(
    (id: string | null) => {
      if (id && id === yo?.id) return `${yo.nombre} (vos)`
      return data?.find((p) => p.id === id)?.nombre ?? "Otra persona"
    },
    [data, yo],
  )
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
