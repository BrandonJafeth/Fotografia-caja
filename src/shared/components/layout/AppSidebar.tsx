import { MoonStar, SunMedium, X } from "lucide-react"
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
import { useTheme } from "@/shared/components/theme-provider"
import { Button } from "@/shared/components/ui/button"
import { SECCIONES, seccionesDe, type Grupo } from "@/app/router/permisos"
import { useRolMenu } from "@/features/auth/store/useSesionStore"
import { EMPRESA } from "@/shared/constants/marca"
import { ICONOS } from "./menu"

const NOMBRE_GRUPO: Record<Grupo, string> = { dia: "Del evento", admin: "Del lugar", dueno: "Dueño" }

export function AppSidebar() {
  const { theme, setTheme } = useTheme()
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  const rol = useRolMenu()
  const secciones = seccionesDe(rol)
  const grupos = (["dia", "admin", "dueno"] as Grupo[])
    .map((g) => ({ g, items: secciones.filter((s) => SECCIONES[s].grupo === g) }))
    .filter((x) => x.items.length > 0)

  const isDark =
    theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark"

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border px-4 flex flex-row items-center justify-between min-h-[calc(3.5rem+var(--safe-area-inset-top))] pt-(--safe-area-inset-top) lg:min-h-[60px] lg:pt-0 py-3">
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
        {grupos.map(({ g, items }, gi) => (
          <div key={g} className={gi > 0 ? "mt-3 border-t border-sidebar-border pt-3" : ""}>
            {grupos.length > 1 && <p className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">{NOMBRE_GRUPO[g]}</p>}
            <SidebarMenu className="gap-0.5">
              {items.map((s) => {
                const { path, titulo } = SECCIONES[s]
                const Icono = ICONOS[s]
                const active = pathname === path || pathname.startsWith(path + "/")
                return (
                  <SidebarMenuItem key={s}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      className={[
                        "h-11 gap-3 rounded-lg text-[15px] transition-colors",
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
          </div>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2 pb-[calc(0.5rem+var(--safe-area-inset-bottom))] lg:pb-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              className="h-11 gap-3 rounded-lg text-[15px] font-normal text-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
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
