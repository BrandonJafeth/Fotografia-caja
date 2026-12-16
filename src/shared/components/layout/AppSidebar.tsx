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
import { SECCIONES, seccionesDe } from "@/app/router/permisos"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { APP_NOMBRE } from "@/shared/constants/marca"
import { ICONOS } from "./menu"

export function AppSidebar() {
  const { theme, setTheme } = useTheme()
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  const rol = useSesionStore((s) => s.perfil?.rol)
  const secciones = seccionesDe(rol)

  const isDark =
    theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark"

  return (
    <Sidebar>
      <SidebarHeader className="border-b px-5 flex flex-row items-center justify-between min-h-[calc(3.5rem+var(--safe-area-inset-top))] pt-(--safe-area-inset-top) lg:min-h-[60px] lg:pt-0 py-3">
        <div className="flex items-center gap-2.5">
          <img src="/logo.svg" alt="" className="size-8 rounded-lg" />
          <h2 className="text-[15px] font-bold leading-snug">{APP_NOMBRE}</h2>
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

      <SidebarContent className="p-2">
        <SidebarMenu className="gap-1">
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
                    "gap-3 text-[15px] transition-colors h-11",
                    active
                      ? "bg-[#708C3E]/15 text-[#708C3E] dark:bg-[#A7D878]/15 dark:text-[#A7D878] font-semibold"
                      : "text-gray-700 dark:text-white/70 hover:bg-white/60 dark:hover:bg-white/5",
                  ].join(" ")}
                >
                  <Link to={path} onClick={() => setOpenMobile(false)}>
                    <Icono className="size-5" />
                    <span>{titulo}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="border-t p-2 pb-[calc(0.5rem+var(--safe-area-inset-bottom))] lg:pb-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              className="gap-3 text-[15px] font-normal text-gray-700 dark:text-white/70 hover:bg-white/60 dark:hover:bg-white/5"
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
