import { ALargeSmall, ChevronRight, MoonStar, SunMedium } from "lucide-react"
import { Link } from "react-router-dom"
import { SECCIONES, type Seccion } from "@/app/router/permisos"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet"
import { useLetraGrande } from "@/shared/hooks/useLetra"
import { cn } from "@/shared/utils"
import { ICONOS } from "./menu"
import { useEsActiva, useModoOscuro } from "./useMenu"

const fila = "flex min-h-14 w-full items-center gap-3.5 px-5 text-left text-[1.05rem] transition hover:bg-accent"

/** Teléfono: lo que no está en la barra. Sube desde abajo, al lado del botón que lo abre. */
export function MenuMas({ abierto, onAbierto, secciones }: { abierto: boolean; onAbierto: (v: boolean) => void; secciones: Seccion[] }) {
  const esActiva = useEsActiva()
  const { oscuro, cambiar } = useModoOscuro()
  const [letraGrande, setLetraGrande] = useLetraGrande()
  const Tema = oscuro ? SunMedium : MoonStar

  return (
    <Sheet open={abierto} onOpenChange={onAbierto}>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-2xl bg-card pb-[calc(0.5rem+var(--safe-area-inset-bottom))] data-[state=closed]:duration-150 data-[state=open]:duration-200"
      >
        <SheetHeader className="px-5 pb-2 pt-4">
          <SheetTitle className="titular text-xl">Más</SheetTitle>
          <SheetDescription className="sr-only">Las demás pantallas y cómo se ve la app</SheetDescription>
        </SheetHeader>
        <ul>
          {secciones.map((s) => {
            const { path, titulo } = SECCIONES[s]
            const Icono = ICONOS[s]
            const activa = esActiva(path)
            return (
              <li key={s}>
                <Link
                  to={path}
                  aria-current={activa ? "page" : undefined}
                  onClick={() => onAbierto(false)}
                  className={cn(fila, "font-semibold", activa ? "bg-primary/12 text-acento" : "text-foreground")}
                >
                  <Icono className="size-6 shrink-0 text-acento" aria-hidden />
                  <span className="min-w-0 flex-1">{titulo}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
        <div className="mt-1 border-t border-border pt-1">
          <button type="button" className={cn(fila, "text-foreground")} onClick={() => setLetraGrande(!letraGrande)}>
            <ALargeSmall className="size-6 shrink-0 text-muted-foreground" aria-hidden /> {letraGrande ? "Letra normal" : "Letra grande"}
          </button>
          <button type="button" className={cn(fila, "text-foreground")} onClick={cambiar}>
            <Tema className="size-6 shrink-0 text-muted-foreground" aria-hidden /> {oscuro ? "Modo claro" : "Modo oscuro"}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
