import { useLocation } from "react-router-dom"
import { menuDe } from "@/app/router/permisos"
import { useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useTheme } from "@/shared/components/theme-provider"

/** Secciones del menú de quien está usando la app (menú lateral y "Más" del teléfono). */
export function useSeccionesMenu() {
  const rol = useRolMenu()
  const miId = useSesionStore((s) => s.perfil?.id)
  const conLugarElegido = useSesionStore((s) => s.lugarSeleccionado !== null)
  // Si es el encargado de algún lugar, Vender y Corte quedan siempre a la mano
  const { data: lugares = [] } = useLugares(rol === "super_admin")
  return menuDe(rol, conLugarElegido || lugares.some((l) => l.activo && !!l.atendido_por && l.atendido_por === miId))
}

export function useEsActiva() {
  const { pathname } = useLocation()
  return (path: string) => pathname === path || pathname.startsWith(path + "/")
}

export function useModoOscuro() {
  const { theme, setTheme } = useTheme()
  const oscuro = theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark"
  return { oscuro, cambiar: () => setTheme(oscuro ? "light" : "dark") }
}
