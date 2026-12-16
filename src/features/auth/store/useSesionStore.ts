import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { Lugar, MetodoPago, Perfil } from "@/shared/types/database.types"

interface SesionState {
  perfil: Perfil | null
  /** lugar propio (encargado, cajero, impresor) */
  lugar: Lugar | null
  /** solo super admin: null = "Todos" */
  lugarSeleccionado: string | null
  /** turno elegido para vender, por lugar ("todos" para super admin sin lugar) */
  turnoElegido: Record<string, string>
  metodo: MetodoPago
  /** mensaje para mostrar en el login (ej. acceso vencido) */
  mensajeLogin: string | null

  setSesion: (perfil: Perfil, lugar: Lugar | null) => void
  setPerfil: (perfil: Perfil) => void
  setLugarSeleccionado: (lugarId: string | null) => void
  elegirTurno: (clave: string, turnoId: string) => void
  setMetodo: (metodo: MetodoPago) => void
  setMensajeLogin: (mensaje: string | null) => void
  limpiar: (mensaje?: string | null) => void
}

export const useSesionStore = create<SesionState>()(
  persist(
    (set) => ({
      perfil: null,
      lugar: null,
      lugarSeleccionado: null,
      turnoElegido: {},
      metodo: "efectivo",
      mensajeLogin: null,

      setSesion: (perfil, lugar) => set({ perfil, lugar, mensajeLogin: null }),
      setPerfil: (perfil) => set({ perfil }),
      setLugarSeleccionado: (lugarSeleccionado) => set({ lugarSeleccionado }),
      elegirTurno: (clave, turnoId) => set((s) => ({ turnoElegido: { ...s.turnoElegido, [clave]: turnoId } })),
      setMetodo: (metodo) => set({ metodo }),
      setMensajeLogin: (mensajeLogin) => set({ mensajeLogin }),
      limpiar: (mensaje = null) =>
        set({ perfil: null, lugar: null, lugarSeleccionado: null, turnoElegido: {}, mensajeLogin: mensaje }),
    }),
    {
      name: "fotografia-caja-sesion",
      storage: createJSONStorage(() => localStorage),
    },
  ),
)

/** Lugar con el que se trabaja: el propio, o el elegido por el super admin (null = todos). */
export function useLugarActivo(): string | null {
  return useSesionStore((s) => (s.perfil?.rol === "super_admin" ? s.lugarSeleccionado : (s.perfil?.lugar_id ?? null)))
}

export function useRol() {
  return useSesionStore((s) => s.perfil?.rol ?? null)
}
