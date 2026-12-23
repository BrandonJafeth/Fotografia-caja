import { useState, type ReactNode } from "react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"
import { Buscador } from "./Buscador"

export interface Opcion {
  id: string
  titulo: string
  detalle?: string
  /** etiqueta corta a la derecha (ej. "abierto") */
  marca?: ReactNode
  /** se ve más apagada (ej. evento cerrado) */
  apagada?: boolean
}

/** Buscando, más que esto no se lee: mejor escribir otra palabra. */
const MAX_RESULTADOS = 12

/**
 * Elegir una opción tocándola (en vez de un desplegable).
 * Muestra las primeras `visibles`; el resto con "Ver todos". La elegida siempre se ve.
 * Con más de 8 opciones aparece un buscador por nombre.
 */
export function ElegirLista({
  etiqueta,
  opciones,
  valor,
  onCambio,
  visibles = 4,
  que = "opciones",
  sinResultado = "Nada se llama así.",
  className,
  tour,
}: {
  etiqueta?: string
  opciones: Opcion[]
  valor: string | null
  onCambio: (id: string) => void
  visibles?: number
  /** qué se elige, para el buscador (ej. "lugares") */
  que?: string
  sinResultado?: string
  className?: string
  /** ancla del recorrido guiado (data-tour) */
  tour?: string
}) {
  const [todos, setTodos] = useState(false)
  const [busqueda, setBusqueda] = useState("")
  const buscando = busqueda.trim() !== ""
  const encontradas = buscando ? opciones.filter((o) => coincide(busqueda, o.titulo, o.detalle)) : []
  const primeras = opciones.slice(0, visibles)
  const elegida = opciones.find((o) => o.id === valor)
  const mostradas = buscando
    ? encontradas.slice(0, MAX_RESULTADOS)
    : todos
      ? opciones
      : elegida && !primeras.includes(elegida)
        ? [...primeras.slice(0, visibles - 1), elegida]
        : primeras

  return (
    <div data-tour={tour} className={className}>
      {etiqueta && <p className="mb-1.5 text-sm font-medium text-muted-foreground">{etiqueta}</p>}
      {opciones.length > MUCHAS && <Buscador className="mb-2" valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${opciones.length} ${que}`} />}
      <div role="radiogroup" aria-label={etiqueta ?? `Elegir entre ${que}`} className="grid gap-2 sm:grid-cols-2">
        {mostradas.map((o) => {
          const activa = o.id === valor
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => {
                setBusqueda("")
                setTodos(false)
                onCambio(o.id)
              }}
              className={cn(
                "flex min-w-0 items-center gap-3 rounded-xl border min-h-12 px-3.5 py-2.5 text-left transition active:scale-[0.99]",
                activa ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
                o.apagada && !activa && "apagado",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className={cn("block break-words text-[0.95rem] font-semibold leading-snug", activa ? "text-acento" : "text-foreground")}>{o.titulo}</span>
                {o.detalle && <span className="block text-xs text-muted-foreground">{o.detalle}</span>}
              </span>
              {o.marca && <span className="shrink-0 text-xs font-semibold">{o.marca}</span>}
              {activa && <Check className="size-4 shrink-0 text-acento" />}
            </button>
          )
        })}
      </div>
      {buscando && encontradas.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">{sinResultado}</p>}
      {buscando && encontradas.length > MAX_RESULTADOS && (
        <p className="mt-2 text-sm text-muted-foreground">Hay {encontradas.length - MAX_RESULTADOS} más. Escribí otra palabra para encontrarlo.</p>
      )}
      {!buscando && opciones.length > visibles && (
        <button
          type="button"
          onClick={() => setTodos((t) => !t)}
          className="mt-1.5 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-acento hover:bg-accent"
        >
          <ChevronDown className={cn("size-4 transition", todos && "rotate-180")} />
          {todos ? "Ver menos" : `Ver todos (${opciones.length})`}
        </button>
      )}
    </div>
  )
}
