import { useEffect } from "react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { recorridoPrimeraVez } from "./recorrido"

/** Arranca el recorrido de la pantalla la primera vez, cuando `listo` (datos cargados). */
export function useRecorridoPrimeraVez(ruta: string, listo: boolean) {
  const perfilId = useSesionStore((s) => s.perfil?.id ?? null)
  useEffect(() => {
    if (!listo || !perfilId) return
    const t = window.setTimeout(() => recorridoPrimeraVez(ruta, perfilId), 700)
    return () => window.clearTimeout(t)
  }, [ruta, listo, perfilId])
}
