import { useState } from "react"
import { Check, ChevronDown, Layers, MapPin } from "lucide-react"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet"
import { cn } from "@/shared/utils"

/** Super admin: ver un lugar o todos (hoja con botones grandes). Los demás ven su lugar fijo. */
export function SelectorLugar() {
  const perfil = useSesionStore((s) => s.perfil)
  const lugarPropio = useSesionStore((s) => s.lugar)
  const seleccionado = useSesionStore((s) => s.lugarSeleccionado)
  const setSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const esSuper = perfil?.rol === "super_admin"
  const { data: lugares = [] } = useLugares(esSuper)
  const [abierto, setAbierto] = useState(false)

  if (!esSuper) {
    return lugarPropio ? (
      <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-foreground/85">
        <MapPin className="size-4 shrink-0 text-acento" />
        <span className="truncate">{lugarPropio.nombre}</span>
      </span>
    ) : null
  }

  const actual = lugares.find((l) => l.id === seleccionado)
  const elegir = (id: string | null) => {
    setSeleccionado(id)
    setAbierto(false)
  }
  const opciones = [
    { id: null, nombre: "Todos los lugares", detalle: "Ver todo junto", activo: true },
    ...lugares.map((l) => ({ id: l.id, nombre: l.nombre, detalle: l.activo ? null : "inactivo", activo: l.activo })),
  ]

  return (
    <Sheet open={abierto} onOpenChange={setAbierto}>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex min-w-0 max-w-[13rem] items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 sm:max-w-[18rem]"
      >
        {actual ? <MapPin className="size-4 shrink-0 text-acento" /> : <Layers className="size-4 shrink-0 text-acento" />}
        <span className="truncate text-sm font-semibold text-foreground">{actual?.nombre ?? "Todos los lugares"}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </button>
      <SheetContent side="bottom" className="max-h-[80svh] rounded-t-3xl border-border bg-popover pb-[calc(1rem+var(--safe-area-inset-bottom))]">
        <SheetHeader className="pb-1">
          <SheetTitle className="titular text-xl">¿Qué lugar querés ver?</SheetTitle>
          <SheetDescription>Ventas, eventos, gastos y reportes se filtran por este lugar.</SheetDescription>
        </SheetHeader>
        <ul className="grid gap-2 overflow-y-auto px-4 sm:grid-cols-2">
          {opciones.map((o) => {
            const activa = o.id === seleccionado
            return (
              <li key={o.id ?? "todos"}>
                <button
                  type="button"
                  onClick={() => elegir(o.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition active:scale-[0.99]",
                    activa ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
                    !o.activo && !activa && "opacity-70",
                  )}
                >
                  {o.id ? <MapPin className="size-5 shrink-0 text-acento" /> : <Layers className="size-5 shrink-0 text-acento" />}
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate font-semibold", activa ? "text-acento" : "text-foreground")}>{o.nombre}</span>
                    {o.detalle && <span className="block text-xs text-muted-foreground">{o.detalle}</span>}
                  </span>
                  {activa && <Check className="size-5 shrink-0 text-acento" />}
                </button>
              </li>
            )
          })}
        </ul>
      </SheetContent>
    </Sheet>
  )
}
