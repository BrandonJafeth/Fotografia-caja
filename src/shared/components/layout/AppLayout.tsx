import { useEffect, useState } from "react"
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom"
import { CloudOff, Compass, Eye, LogOut, TimerReset } from "lucide-react"
import { sileo } from "sileo"
import { SidebarProvider, SidebarTrigger } from "@/shared/components/ui/sidebar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { barraDe } from "@/app/router/permisos"
import { cn } from "@/shared/utils"
import { cerrarSesion } from "@/features/auth/services/auth.service"
import { outbox, useOutboxStore } from "@/shared/offline/outboxApp"
import { useAplicarLetra } from "@/shared/hooks/useLetra"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { InstalarApp } from "@/shared/components/pwa/InstalarApp"
import { VigilanteSesion } from "@/shared/components/VigilanteSesion"
import { AccesoVencido } from "@/shared/components/AccesoVencido"
import { iniciarRecorrido } from "@/shared/components/recorrido/recorrido"
import { AppSidebar } from "./AppSidebar"
import { EMPRESA } from "@/shared/constants/marca"
import { BarraInferior } from "./BarraInferior"
import { BarraLugares, SelectorLugar } from "./SelectorLugar"
import { NOMBRE_ROL } from "./menu"

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}

/** Aviso cuando al acceso le queda menos de una hora (así no lo agarra a media venta). */
function AvisoVencimiento({ expiraEn }: { expiraEn: string }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  const faltan = new Date(expiraEn).getTime() - ahora
  if (faltan <= 0 || faltan > 60 * 60_000) return null
  const min = Math.max(1, Math.round(faltan / 60_000))
  return (
    <div role="status" className="flex items-center gap-2 border-b border-aviso/40 bg-aviso/10 px-3 py-2 text-sm text-foreground lg:px-6">
      <TimerReset className="size-4 shrink-0 text-aviso" />
      <p className="min-w-0">
        Tu acceso vence en <b className="cifra font-semibold text-aviso">{min} min</b>. Si hay ventas sin subir, buscá señal antes.
      </p>
    </div>
  )
}

export default function AppLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const perfil = useSesionStore((s) => s.perfil)
  const vistaComo = useSesionStore((s) => s.vistaComo)
  const setVistaComo = useSesionStore((s) => s.setVistaComo)
  const accesoCerrado = useSesionStore((s) => s.accesoCerrado)
  const pendientes = useOutboxStore((s) => s.pendientes.length)
  const { isOnline } = useNetwork()
  const conBarra = barraDe(useRolMenu()).length > 0
  useAplicarLetra()

  if (!perfil) return <Navigate to="/login" replace />

  const salir = async () => {
    // Nunca cerrar sesión con ventas sin subir (se perderían de vista)
    const { pendientes: cola } = await outbox.obtener()
    if (cola.length > 0) {
      sileo.warning({
        title: `Hay ${cola.length} sin subir`,
        description: "Conectate a internet y tocá Sincronizar antes de cerrar sesión.",
        duration: 4000,
      })
      return
    }
    await cerrarSesion()
    navigate("/login", { replace: true })
  }

  return (
    <SidebarProvider>
      <VigilanteSesion />
      <AppSidebar />
      <main className="w-full min-w-0">
        <header
          className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-border bg-background px-3 lg:px-6
          pt-[var(--safe-area-inset-top)]
          h-[calc(3.5rem+var(--safe-area-inset-top))]
          lg:h-[60px] transition-colors"
        >
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className={cn("size-10", conBarra && "max-md:hidden")} data-tour="abrir-menu" />
            {perfil.rol === "super_admin" ? (
              <span className="titular truncate text-base text-foreground">{EMPRESA}</span>
            ) : (
              <div data-tour="lugar" className="min-w-0">
                <SelectorLugar />
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {(!isOnline || pendientes > 0) && (
              <span
                data-tour="pendientes"
                className="cifra flex items-center gap-1 rounded-full bg-aviso/15 px-2.5 py-1 text-xs font-bold text-aviso"
                title={isOnline ? "Por subir" : "Sin señal"}
              >
                {!isOnline && <CloudOff className="size-3.5" />}
                {pendientes > 0 ? pendientes : "Sin señal"}
              </span>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Cuenta"
                  data-tour="cuenta"
                  className="flex size-10 items-center justify-center rounded-full border border-primary/50 bg-card text-sm font-semibold text-acento transition hover:border-primary"
                >
                  {iniciales(perfil.nombre) || "?"}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-xl border-border bg-popover">
                <DropdownMenuLabel>
                  <p className="titular truncate text-base">{perfil.nombre}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    {perfil.usuario} · {NOMBRE_ROL[perfil.rol]}
                  </p>
                  {perfil.expira_en && (
                    <p className="text-xs font-normal text-muted-foreground">
                      Vence {new Date(perfil.expira_en).toLocaleString("es-CR", { weekday: "short", hour: "numeric", minute: "2-digit" })}
                    </p>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void iniciarRecorrido(pathname, true)} className="cursor-pointer">
                  <Compass className="mr-2 size-4" />
                  Recorrido de esta pantalla
                </DropdownMenuItem>
                <DropdownMenuItem onClick={salir} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="mr-2 size-4" />
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <BarraLugares />

        {perfil.expira_en && !accesoCerrado && <AvisoVencimiento expiraEn={perfil.expira_en} />}

        {vistaComo && perfil.rol === "super_admin" && (
          <div className="sticky top-[calc(3.5rem+var(--safe-area-inset-top))] z-30 flex items-center gap-3 border-b border-primary/40 bg-background px-3 py-2 text-sm lg:top-[60px] lg:px-6">
            <Eye className="size-4 shrink-0 text-acento" />
            <p className="min-w-0 flex-1 truncate text-foreground">
              Viendo como <b className="font-semibold text-acento">{NOMBRE_ROL[vistaComo].toLowerCase()}</b>
              <span className="hidden text-muted-foreground sm:inline"> · vista previa con tus datos</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setVistaComo(null)
                navigate("/app/vista-roles")
              }}
              className="btn-primario shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              Volver a super admin
            </button>
          </div>
        )}

        <div className={cn("px-3 py-4 md:p-6 lg:p-8 pb-[calc(1.5rem+var(--safe-area-inset-bottom))]", conBarra && "max-md:pb-[calc(5.5rem+var(--safe-area-inset-bottom))]")}>
          {accesoCerrado ? <AccesoVencido /> : <Outlet />}
          {/* Al final: el cajero ve primero la caja, no el aviso */}
          <div className="mx-auto mt-4 max-w-3xl empty:hidden">
            <InstalarApp />
          </div>
        </div>
        <BarraInferior />
      </main>
    </SidebarProvider>
  )
}
