import { useEffect, type ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { cerrarSesionSegura } from "@/features/auth/services/auth.service"
import { resolverAcceso, type Seccion } from "@/app/router/permisos"

function SalidaForzada({ mensaje }: { mensaje?: string }) {
  useEffect(() => {
    void cerrarSesionSegura(mensaje)
  }, [mensaje])
  return null
}

/** Guard por rol: cada rol solo entra a sus secciones. */
export function ProtectedRoute({ seccion, children }: { seccion: Seccion; children: ReactNode }) {
  const perfil = useSesionStore((s) => s.perfil)
  const vistaComo = useSesionStore((s) => s.vistaComo)
  const accesoCerrado = useSesionStore((s) => s.accesoCerrado)
  const acceso = resolverAcceso(perfil, seccion, new Date(), vistaComo)

  if (acceso.tipo === "login") {
    // AppLayout muestra la pantalla de acceso vencido con ventas por subir
    if (perfil && accesoCerrado) return null
    if (perfil) return <SalidaForzada mensaje={acceso.mensaje} />
    return <Navigate to="/login" replace />
  }
  if (acceso.tipo === "redirigir") return <Navigate to={acceso.a} replace />
  return <>{children}</>
}
