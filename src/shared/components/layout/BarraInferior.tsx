import { Menu } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { barraDe, SECCIONES } from "@/app/router/permisos"
import { useRolMenu } from "@/features/auth/store/useSesionStore"
import { useSidebar } from "@/shared/components/ui/sidebar"
import { cn } from "@/shared/utils"
import { ICONOS } from "./menu"

const boton = "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[0.72rem] font-semibold leading-none transition"

/**
 * Teléfono: lo que más se usa, siempre en el mismo lugar y a un toque. "Más" abre el menú completo.
 * El cajero y el impresor no la tienen: su pantalla es una sola y el botón de vender necesita el espacio.
 */
export function BarraInferior() {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const secciones = barraDe(useRolMenu())
  if (secciones.length === 0) return null
  return (
    <nav
      aria-label="Pantallas principales"
      data-tour="barra"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-1 pb-(--safe-area-inset-bottom) md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 py-0.5">
        {secciones.map((s) => {
          const { path, titulo, corto } = SECCIONES[s]
          const Icono = ICONOS[s]
          const activa = pathname === path
          return (
            <li key={s} className="min-w-0">
              <Link to={path} aria-current={activa ? "page" : undefined} className={cn(boton, activa ? "text-acento" : "text-muted-foreground")}>
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", activa && "bg-primary text-primary-foreground")}>
                  <Icono className="size-5" aria-hidden />
                </span>
                {corto ?? titulo}
              </Link>
            </li>
          )
        })}
        <li className="min-w-0">
          <button type="button" data-tour="abrir-menu" onClick={() => setOpenMobile(true)} className={cn(boton, "text-muted-foreground")}>
            <span className="flex h-7 w-12 items-center justify-center">
              <Menu className="size-5" aria-hidden />
            </span>
            Más
          </button>
        </li>
      </ul>
    </nav>
  )
}
