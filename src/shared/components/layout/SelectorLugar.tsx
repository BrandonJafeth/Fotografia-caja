import { useState } from "react"
import { Check, Layers, MapPin, Search } from "lucide-react"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet"
import { cn } from "@/shared/utils"
import { lugaresALaVista } from "./lugaresALaVista"

/** Para buscar sin importar tildes ni mayúsculas. */
const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

const pastilla = (activa: boolean) =>
  cn(
    "flex min-h-10 min-w-0 max-w-[10.5rem] items-center gap-1.5 rounded-full border px-3 text-sm font-semibold sm:max-w-[16rem] transition active:scale-[0.98]",
    activa ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50",
  )

/**
 * Super admin: barra de lugares bajo el encabezado. Sin deslizar de lado:
 * "Todos" + los lugares con turno abierto hoy (los que de verdad se atienden) + "Otro lugar".
 * Los demás roles ven su lugar fijo en el encabezado (SelectorLugar).
 */
export function BarraLugares() {
  const esSuper = useSesionStore((s) => s.perfil?.rol === "super_admin")
  const seleccionado = useSesionStore((s) => s.lugarSeleccionado)
  const setSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const { data: lugares = [] } = useLugares(esSuper)
  const { data: turnos = [] } = useTurnosAbiertos(null)
  const [hoja, setHoja] = useState(false)

  if (!esSuper || lugares.length === 0) return null

  const { visibles, quedan } = lugaresALaVista(lugares, turnos, seleccionado)
  const conTurno = new Set(turnos.map((t) => t.lugar_id))

  return (
    <nav aria-label="Lugar" data-tour="lugar" className="border-b border-border bg-background px-3 py-2.5 lg:px-6">
      <ul className="flex flex-wrap gap-2">
        <li className="min-w-0">
          <button type="button" aria-pressed={seleccionado === null} onClick={() => setSeleccionado(null)} className={pastilla(seleccionado === null)}>
            <Layers className="size-4 shrink-0" aria-hidden />
            Todos
          </button>
        </li>
        {visibles.map((l) => {
          const activa = l.id === seleccionado
          return (
            <li key={l.id} className="min-w-0">
              <button type="button" aria-pressed={activa} onClick={() => setSeleccionado(l.id)} className={pastilla(activa)}>
                {conTurno.has(l.id) ? (
                  <span
                    role="img"
                    aria-label="turno abierto"
                    className={cn("size-2 shrink-0 rounded-full", activa ? "bg-primary-foreground" : "bg-exito")}
                  />
                ) : (
                  <MapPin className="size-4 shrink-0" aria-hidden />
                )}
                <span className="truncate" title={l.nombre}>{l.nombre}</span>
              </button>
            </li>
          )
        })}
        {quedan > 0 && (
          <li className="min-w-0">
            <button type="button" onClick={() => setHoja(true)} className={cn(pastilla(false), "border-dashed")}>
              <Search className="size-4 shrink-0" aria-hidden />
              {visibles.length === 0 ? `Elegir lugar (${quedan})` : `Otro (${quedan})`}
            </button>
          </li>
        )}
      </ul>
      <HojaLugares abierta={hoja} onCerrar={() => setHoja(false)} conTurno={conTurno} />
    </nav>
  )
}

/** Hoja con todos los lugares: buscador si son muchos, los que tienen turno primero. */
function HojaLugares({ abierta, onCerrar, conTurno }: { abierta: boolean; onCerrar: () => void; conTurno: Set<string> }) {
  const seleccionado = useSesionStore((s) => s.lugarSeleccionado)
  const setSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const { data: lugares = [] } = useLugares(true)
  const [busqueda, setBusqueda] = useState("")

  const elegir = (id: string) => {
    setSeleccionado(id)
    setBusqueda("")
    onCerrar()
  }
  const q = normalizar(busqueda.trim())
  const orden = (l: { id: string; activo: boolean }) => (conTurno.has(l.id) ? 0 : l.activo ? 1 : 2)
  const filtrados = [...lugares].sort((a, b) => orden(a) - orden(b)).filter((l) => !q || normalizar(l.nombre).includes(q))

  return (
    <Sheet open={abierta} onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent side="bottom" className="max-h-[85svh] rounded-t-3xl border-border bg-popover pb-[calc(1rem+var(--safe-area-inset-bottom))]">
        <SheetHeader className="pb-1">
          <SheetTitle className="titular text-xl">¿Qué lugar querés ver?</SheetTitle>
          <SheetDescription>Ventas, eventos, gastos y reportes se filtran por este lugar.</SheetDescription>
        </SheetHeader>
        {lugares.length > 6 && (
          <label className="relative mx-4 block">
            <span className="sr-only">Buscar lugar</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder={`Buscar entre ${lugares.length} lugares`}
              className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground"
            />
          </label>
        )}
        {filtrados.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">Ningún lugar se llama así.</p>}
        <ul className="grid grid-cols-1 gap-2 overflow-y-auto px-4 sm:grid-cols-2">
          {filtrados.map((l) => {
            const activa = l.id === seleccionado
            return (
              <li key={l.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => elegir(l.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition active:scale-[0.99]",
                    activa ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
                    !l.activo && !activa && "apagado",
                  )}
                >
                  <MapPin className="size-5 shrink-0 text-acento" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block break-words font-semibold leading-snug", activa ? "text-acento" : "text-foreground")}>{l.nombre}</span>
                    <span className="block text-xs text-muted-foreground">
                      {conTurno.has(l.id) ? "Turno abierto ahora" : l.activo ? "Sin turno abierto" : "Inactivo"}
                    </span>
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

/** Encargado, cajero e impresor: su lugar fijo en el encabezado. El super admin elige en BarraLugares. */
export function SelectorLugar() {
  const lugarPropio = useSesionStore((s) => (s.perfil?.rol === "super_admin" ? null : s.lugar))
  if (!lugarPropio) return null
  return (
    <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-foreground">
      <MapPin className="size-4 shrink-0 text-acento" />
      <span className="truncate">{lugarPropio.nombre}</span>
    </span>
  )
}
