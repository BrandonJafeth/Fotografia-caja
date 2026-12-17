import { useState, type ReactNode } from "react"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/shared/utils"

export interface Opcion {
  id: string
  titulo: string
  detalle?: ReactNode
  /** etiqueta corta a la derecha (ej. "abierto") */
  marca?: ReactNode
  /** se ve más apagada (ej. evento cerrado) */
  apagada?: boolean
}

/**
 * Elegir una opción tocándola (en vez de un desplegable).
 * Muestra las primeras `visibles`; el resto con "Ver todos". La elegida siempre se ve.
 */
export function ElegirLista({
  etiqueta,
  opciones,
  valor,
  onCambio,
  visibles = 4,
  className,
  tour,
}: {
  etiqueta?: string
  opciones: Opcion[]
  valor: string | null
  onCambio: (id: string) => void
  visibles?: number
  className?: string
  /** ancla del recorrido guiado (data-tour) */
  tour?: string
}) {
  const [todos, setTodos] = useState(false)
  const primeras = opciones.slice(0, visibles)
  const elegida = opciones.find((o) => o.id === valor)
  const mostradas = todos
    ? opciones
    : elegida && !primeras.includes(elegida)
      ? [...primeras.slice(0, visibles - 1), elegida]
      : primeras
  const ocultas = opciones.length - mostradas.length

  return (
    <div data-tour={tour} className={className}>
      {etiqueta && <p className="mb-1.5 text-sm font-medium text-foreground/80">{etiqueta}</p>}
      <div role="radiogroup" aria-label={etiqueta} className="grid gap-2 sm:grid-cols-2">
        {mostradas.map((o) => {
          const activa = o.id === valor
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => onCambio(o.id)}
              className={cn(
                "flex min-w-0 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99]",
                activa ? "border-primary bg-primary/12 ring-1 ring-inset ring-primary" : "border-border bg-card hover:border-primary/40",
                o.apagada && !activa && "apagado",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-sm font-semibold", activa ? "text-acento" : "text-foreground")}>{o.titulo}</span>
                {o.detalle && <span className="block truncate text-xs text-muted-foreground">{o.detalle}</span>}
              </span>
              {o.marca && <span className="shrink-0 text-xs font-semibold">{o.marca}</span>}
              {activa && <Check className="size-4 shrink-0 text-acento" />}
            </button>
          )
        })}
      </div>
      {(ocultas > 0 || todos) && opciones.length > visibles && (
        <button
          type="button"
          onClick={() => setTodos((t) => !t)}
          className="mt-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-acento hover:bg-accent"
        >
          <ChevronDown className={cn("size-4 transition", todos && "rotate-180")} />
          {todos ? "Ver menos" : `Ver todos (${opciones.length})`}
        </button>
      )}
    </div>
  )
}
