import { useEffect } from "react"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { useRol } from "@/features/auth/store/useSesionStore"

interface LetraState {
  /** null = no la ha tocado: grande para el super admin, normal para los demás */
  grande: boolean | null
  setGrande: (v: boolean) => void
}

const useLetraStore = create<LetraState>()(
  persist((set) => ({ grande: null, setGrande: (grande) => set({ grande }) }), { name: "fotografia-caja-letra" }),
)

export function useLetraGrande() {
  const rol = useRol()
  const { grande, setGrande } = useLetraStore()
  return [grande ?? rol === "super_admin", setGrande] as const
}

/** Agranda todo (la app mide en rem). Solo dentro de la app; el login queda igual. */
export function useAplicarLetra() {
  const [grande] = useLetraGrande()
  useEffect(() => {
    document.documentElement.style.fontSize = grande ? "112.5%" : ""
    return () => {
      document.documentElement.style.fontSize = ""
    }
  }, [grande])
}
