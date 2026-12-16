import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { Lugar, MetodoPago, Perfil } from "@/shared/types/database.types"
import { rolEfectivo, type RolVista } from "@/app/router/permisos"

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
  /** solo super admin: ver la app como otro rol (vista previa) */
  vistaComo: RolVista | null

  setSesion: (perfil: Perfil, lugar: Lugar | null) => void
  setPerfil: (perfil: Perfil) => void
  setLugarSeleccionado: (lugarId: string | null) => void
  elegirTurno: (clave: string, turnoId: string) => void
  setMetodo: (metodo: MetodoPago) => void
  setMensajeLogin: (mensaje: string | null) => void
  setVistaComo: (rol: RolVista | null) => void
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
      vistaComo: null,

      setSesion: (perfil, lugar) => set({ perfil, lugar, mensajeLogin: null }),
      setPerfil: (perfil) => set({ perfil }),
      setLugarSeleccionado: (lugarSeleccionado) => set({ lugarSeleccionado }),
      elegirTurno: (clave, turnoId) => set((s) => ({ turnoElegido: { ...s.turnoElegido, [clave]: turnoId } })),
      setMetodo: (metodo) => set({ metodo }),
      setMensajeLogin: (mensajeLogin) => set({ mensajeLogin }),
      setVistaComo: (vistaComo) => set({ vistaComo }),
      limpiar: (mensaje = null) =>
        set({ perfil: null, lugar: null, lugarSeleccionado: null, turnoElegido: {}, mensajeLogin: mensaje, vistaComo: null }),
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

/** Rol con el que se arma el menú (el super admin puede estar viendo como otro rol). */
export function useRolMenu() {
  return useSesionStore((s) => (s.perfil ? rolEfectivo(s.perfil.rol, s.vistaComo) : null))
}

export function useRol() {
  return useSesionStore((s) => s.perfil?.rol ?? null)
}
