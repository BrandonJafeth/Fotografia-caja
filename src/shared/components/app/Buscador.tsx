import { Search } from "lucide-react"
import { cn } from "@/shared/utils"

/** Campo para buscar por nombre dentro de una lista larga. Enter no envía el formulario donde esté. */
export function Buscador({
  valor,
  onCambio,
  etiqueta,
  className,
}: {
  valor: string
  onCambio: (v: string) => void
  /** ej. "Buscar entre 50 lugares" */
  etiqueta: string
  className?: string
}) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{etiqueta}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return
          e.preventDefault()
          e.currentTarget.blur()
        }}
        placeholder={etiqueta}
        className="h-12 w-full rounded-xl border border-input bg-background pl-11 pr-3 text-base text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"
      />
    </label>
  )
}
