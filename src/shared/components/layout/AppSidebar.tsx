import { ALargeSmall, MoonStar, SunMedium, X } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/shared/components/ui/sidebar"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useTheme } from "@/shared/components/theme-provider"
import { Button } from "@/shared/components/ui/button"
import { menuDe, SECCIONES } from "@/app/router/permisos"
import { useLetraGrande } from "@/shared/hooks/useLetra"
import { useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { EMPRESA } from "@/shared/constants/marca"
import { ICONOS } from "./menu"

export function AppSidebar() {
  const { theme, setTheme } = useTheme()
  const { setOpenMobile } = useSidebar()
  const [letraGrande, setLetraGrande] = useLetraGrande()
  const { pathname } = useLocation()
  const rol = useRolMenu()
  const miId = useSesionStore((s) => s.perfil?.id)
  const conLugarElegido = useSesionStore((s) => s.lugarSeleccionado !== null)
  // Si es el encargado de algún lugar, Vender y Corte quedan siempre a la mano
  const { data: lugares = [] } = useLugares(rol === "super_admin")
  const atendiendo = conLugarElegido || lugares.some((l) => l.activo && !!l.atendido_por && l.atendido_por === miId)
  const secciones = menuDe(rol, atendiendo)

  const isDark =
    theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark"

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border px-4 flex flex-row items-center justify-between min-h-[calc(3.5rem+var(--safe-area-inset-top))] pt-(--safe-area-inset-top) lg:min-h-[60px] lg:pt-0 pb-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src="/marca/obturador.png" alt="" width={36} height={36} className="size-9 shrink-0" />
          <div className="min-w-0 leading-tight">
            <p className="titular truncate text-[1.05rem] text-foreground">{EMPRESA}</p>
            <p className="text-xs text-muted-foreground">Caja de eventos</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-lg md:hidden"
          onClick={() => setOpenMobile(false)}
          aria-label="Cerrar menú"
        >
          <X className="size-5" />
        </Button>
      </SidebarHeader>

      <SidebarContent className="gap-0 p-2">
        <SidebarMenu className="gap-0.5" data-tour="menu">
          {secciones.map((s) => {
            const { path, titulo } = SECCIONES[s]
            const Icono = ICONOS[s]
            const active = pathname === path || pathname.startsWith(path + "/")
            return (
              <SidebarMenuItem key={s}>
                <SidebarMenuButton
                  asChild
                  isActive={active}
                  className={[
                    "h-11 gap-3 rounded-lg text-[0.94rem] transition-colors",
                    active
                      ? "bg-primary/12 font-semibold text-acento hover:bg-primary/15 hover:text-acento data-[active=true]:bg-primary/12 data-[active=true]:text-acento"
                      : "text-foreground/80 hover:bg-sidebar-accent hover:text-foreground",
                  ].join(" ")}
                >
                  <Link to={path} onClick={() => setOpenMobile(false)}>
                    <Icono className={active ? "size-5 text-acento" : "size-5 text-muted-foreground"} />
                    <span>{titulo}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2 pb-[calc(0.5rem+var(--safe-area-inset-bottom))] lg:pb-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-11 gap-3 rounded-lg text-[0.94rem] font-normal text-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
              onClick={() => setLetraGrande(!letraGrande)}
            >
              <ALargeSmall className="size-5" />
              <span>{letraGrande ? "Letra normal" : "Letra grande"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-11 gap-3 rounded-lg text-[0.94rem] font-normal text-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
              onClick={() => setTheme(isDark ? "light" : "dark")}
            >
              {isDark ? <SunMedium className="size-5" /> : <MoonStar className="size-5" />}
              <span>{isDark ? "Modo claro" : "Modo oscuro"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
