import { Navigate, Outlet, useNavigate } from "react-router-dom"
import { CloudOff, LogOut } from "lucide-react"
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
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { cerrarSesion } from "@/features/auth/services/auth.service"
import { outbox, useOutboxStore } from "@/shared/offline/outboxApp"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { InstalarIphone } from "@/shared/components/pwa/InstalarIphone"
import { VigilanteSesion } from "@/shared/components/VigilanteSesion"
import { AppSidebar } from "./AppSidebar"
import { SelectorLugar } from "./SelectorLugar"
import { NOMBRE_ROL } from "./menu"

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("")
}

export default function AppLayout() {
  const navigate = useNavigate()
  const perfil = useSesionStore((s) => s.perfil)
  const pendientes = useOutboxStore((s) => s.pendientes.length)
  const { isOnline } = useNetwork()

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
          className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-border/50 bg-white/70 dark:bg-background/70 backdrop-blur-md px-3 lg:px-6
          pt-[var(--safe-area-inset-top)]
          h-[calc(3.5rem+var(--safe-area-inset-top))]
          lg:h-[60px] transition-colors"
        >
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger className="size-10" />
            <SelectorLugar />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {(!isOnline || pendientes > 0) && (
              <span
                className="flex items-center gap-1 rounded-full bg-[#E9A03B]/15 px-2.5 py-1 text-xs font-bold text-[#B9761F] dark:text-[#F0A94A]"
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
                  className="flex size-10 items-center justify-center rounded-full border border-border/50 bg-[#708C3E]/15 text-sm font-bold text-[#5B732E] shadow-sm dark:text-[#A7D878]"
                >
                  {iniciales(perfil.nombre) || "?"}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate font-semibold">{perfil.nombre}</p>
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
                <DropdownMenuItem onClick={salir} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="mr-2 size-4" />
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="px-3 py-4 md:p-6 lg:p-8 pb-[calc(1.5rem+var(--safe-area-inset-bottom))]">
          <div className="mx-auto mb-4 max-w-3xl empty:hidden">
            <InstalarIphone />
          </div>
          <Outlet />
        </div>
      </main>
    </SidebarProvider>
  )
}
