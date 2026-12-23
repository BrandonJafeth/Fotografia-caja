import { useState } from "react"
import { Check, ChevronDown, Layers, MapPin, Search } from "lucide-react"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useLugaresConEvento } from "@/features/eventos/hooks/useLugaresConEvento"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { Buscador } from "@/shared/components/app/Buscador"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"
import type { Lugar } from "@/shared/types/database.types"
import { lugaresALaVista } from "./lugaresALaVista"

const pastilla = (activa: boolean) =>
  cn(
    "flex min-h-11 w-full items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition active:scale-[0.98]",
    activa ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50",
  )

/**
 * Super admin: qué lugar está viendo. Siempre una sola fila, haya 2 lugares o 50.
 * Teléfono y tableta: un botón con el lugar elegido. Computadora: además, los que tienen evento abierto a un toque.
 * Los demás lugares se buscan en la hoja. Los otros roles ven su lugar fijo en el encabezado (SelectorLugar).
 */
export function BarraLugares() {
  const esSuper = useSesionStore((s) => s.perfil?.rol === "super_admin")
  const seleccionado = useSesionStore((s) => s.lugarSeleccionado)
  const setSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const { data: lugares = [] } = useLugares(esSuper)
  const { conEvento, vendiendo } = useLugaresConEvento(esSuper)
  const [hoja, setHoja] = useState(false)

  if (!esSuper || lugares.length === 0) return null

  const elegido = lugares.find((l) => l.id === seleccionado) ?? null
  const visibles = lugaresALaVista(conEvento, elegido)

  return (
    <nav aria-label="Lugar" data-tour="lugar" className="border-b border-border bg-background px-3 py-2 lg:px-6">
      <button
        type="button"
        onClick={() => setHoja(true)}
        aria-haspopup="dialog"
        className="flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-1.5 text-left transition active:scale-[0.99] xl:hidden"
      >
        {elegido ? <MapPin className="size-5 shrink-0 text-acento" aria-hidden /> : <Layers className="size-5 shrink-0 text-acento" aria-hidden />}
        <span className="min-w-0 flex-1 line-clamp-2 break-words text-base font-semibold leading-snug text-foreground">{elegido?.nombre ?? "Todos los lugares"}</span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-muted-foreground">
          Cambiar <ChevronDown className="size-4" aria-hidden />
        </span>
      </button>

      <ul className="hidden gap-2 xl:flex">
        <li className="shrink-0">
          <button type="button" aria-pressed={!elegido} onClick={() => setSeleccionado(null)} className={pastilla(!elegido)}>
            <Layers className="size-4 shrink-0" aria-hidden />
            Todos
          </button>
        </li>
        {visibles.map((l) => {
          const activa = l.id === seleccionado
          return (
            <li key={l.id} className="min-w-0 max-w-[14rem]">
              <button type="button" aria-pressed={activa} title={l.nombre} onClick={() => setSeleccionado(l.id)} className={pastilla(activa)}>
                {vendiendo.has(l.id) ? (
                  <span role="img" aria-label="vendiendo ahora" className={cn("size-2 shrink-0 rounded-full", activa ? "bg-primary-foreground" : "bg-exito")} />
                ) : (
                  <MapPin className="size-4 shrink-0" aria-hidden />
                )}
                <span className="truncate">{l.nombre}</span>
              </button>
            </li>
          )
        })}
        <li className="shrink-0">
          <button type="button" onClick={() => setHoja(true)} aria-haspopup="dialog" className={cn(pastilla(false), "border-dashed")}>
            <Search className="size-4 shrink-0" aria-hidden />
            {visibles.length === 0 ? "Elegir un lugar" : "Otro lugar"}
          </button>
        </li>
      </ul>

      <Sheet open={hoja} onOpenChange={setHoja}>
        <SheetContent
          side="bottom"
          // sin foco en el buscador: en el teléfono abriría el teclado encima de los lugares
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus()
          }}
          // alto fijo con muchos lugares: al buscar, la lista se acorta y el campo quedaría tapado por el teclado
          className={cn(
            "max-h-[calc(var(--alto-visible,100dvh)*0.88)] gap-3 rounded-t-3xl outline-none md:mx-auto md:max-w-3xl border-border bg-popover pb-[calc(0.75rem+var(--safe-area-inset-bottom))]",
            lugares.length > MUCHAS && "h-[calc(var(--alto-visible,100dvh)*0.88)]",
          )}
        >
          <ContenidoHoja lugares={lugares} conEvento={conEvento} vendiendo={vendiendo} onCerrar={() => setHoja(false)} />
        </SheetContent>
      </Sheet>
    </nav>
  )
}

/** Los que tienen evento abierto a la vista; el resto, con el buscador o "Ver los otros". */
function ContenidoHoja({ lugares, conEvento, vendiendo, onCerrar }: { lugares: Lugar[]; conEvento: Lugar[]; vendiendo: Set<string>; onCerrar: () => void }) {
  const seleccionado = useSesionStore((s) => s.lugarSeleccionado)
  const setSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const [busqueda, setBusqueda] = useState("")
  const [verOtros, setVerOtros] = useState(false)

  const buscando = busqueda.trim() !== ""
  const abiertos = conEvento.filter((l) => coincide(busqueda, l.nombre))
  const otros = lugares
    .filter((l) => !conEvento.includes(l) && coincide(busqueda, l.nombre))
    .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))
  const mostrarOtros = buscando || verOtros || lugares.length <= MUCHAS || conEvento.length === 0

  const elegir = (id: string | null) => {
    setSeleccionado(id)
    onCerrar()
  }
  const fila = (id: string | null, nombre: string, detalle: string | null, apagado = false) => {
    const activa = id === seleccionado
    return (
      <li key={id ?? "todos"} className="min-w-0">
        <button
          type="button"
          aria-pressed={activa}
          onClick={() => elegir(id)}
          className={cn(
            "flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition active:scale-[0.99]",
            activa ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
            apagado && !activa && "apagado",
          )}
        >
          {id ? <MapPin className="size-5 shrink-0 text-acento" aria-hidden /> : <Layers className="size-5 shrink-0 text-acento" aria-hidden />}
          <span className="min-w-0 flex-1">
            <span className="block break-words text-base font-semibold leading-snug text-foreground">{nombre}</span>
            {detalle && <span className={cn("block text-sm", id && vendiendo.has(id) ? "text-exito" : "text-muted-foreground")}>{detalle}</span>}
          </span>
          {activa && <Check className="size-5 shrink-0 text-acento" aria-hidden />}
        </button>
      </li>
    )
  }

  return (
    <>
      <SheetHeader className="pb-0">
        <SheetTitle className="titular pr-8 text-xl">¿Qué lugar querés ver?</SheetTitle>
        <SheetDescription>Todas las pantallas muestran solo lo de ese lugar.</SheetDescription>
      </SheetHeader>
      {lugares.length > MUCHAS && <Buscador className="mx-4" valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${lugares.length} lugares`} />}
      <div className="grid min-h-0 content-start gap-5 overflow-y-auto overscroll-contain px-4 pb-2 pt-0.5">
        {!buscando && <ul>{fila(null, "Todos los lugares", "Todo junto")}</ul>}
        {abiertos.length > 0 && (
          <section aria-labelledby="hoja-abiertos">
            <h3 id="hoja-abiertos" className="mb-2 text-base font-semibold text-foreground">
              Con evento abierto
            </h3>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {abiertos.map((l) => fila(l.id, l.nombre, vendiendo.has(l.id) ? "Vendiendo ahora" : null))}
            </ul>
          </section>
        )}
        {otros.length > 0 &&
          (mostrarOtros ? (
            <section aria-labelledby="hoja-otros">
              <h3 id="hoja-otros" className="mb-2 text-base font-semibold text-foreground">
                Sin evento abierto
              </h3>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">{otros.map((l) => fila(l.id, l.nombre, l.activo ? null : "Ya no trabajamos aquí", !l.activo))}</ul>
            </section>
          ) : (
            <button type="button" onClick={() => setVerOtros(true)} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-base font-semibold text-acento">
              <ChevronDown className="size-5" aria-hidden /> Ver los otros {otros.length} lugares
            </button>
          ))}
        {buscando && abiertos.length + otros.length === 0 && <p className="py-6 text-center text-base text-muted-foreground">Ningún lugar se llama así.</p>}
      </div>
    </>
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
