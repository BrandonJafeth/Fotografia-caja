import { useState, type ReactNode } from "react"
import { Compass, Lightbulb } from "lucide-react"
import { useLocation } from "react-router-dom"
import { iniciarRecorrido } from "@/shared/components/recorrido/recorrido"
import { useRecorridoPrimeraVez } from "@/shared/components/recorrido/useRecorridoPrimeraVez"
import { cn } from "@/shared/utils"
import { panelClass } from "./estilos"

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn(panelClass, "p-4", className)}>{children}</div>
}

const CLAVE_AYUDA = "fotografia-caja-ayudas-ocultas"

function leerOcultas(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_AYUDA) ?? "[]") as string[]
  } catch {
    return []
  }
}

/** Si la explicación de una pantalla está oculta (se recuerda en el teléfono). */
function useAyudaOculta(clave: string) {
  const [oculta, setOculta] = useState(() => leerOcultas().includes(clave))
  const cambiar = (v: boolean) => {
    const resto = leerOcultas().filter((c) => c !== clave)
    localStorage.setItem(CLAVE_AYUDA, JSON.stringify(v ? [...resto, clave] : resto))
    setOculta(v)
  }
  return [oculta, cambiar] as const
}

/**
 * Explicación de la pantalla: mismo formato en toda la app.
 * Una o dos frases en palabras simples; "Entendido, ocultar" la oculta y el botón Recorrido la vuelve a mostrar.
 */
export function Explicacion({ children, onOcultar }: { children: ReactNode; onOcultar: () => void }) {
  return (
    <div role="note" data-tour="explicacion" className="flex items-start gap-3 rounded-xl border border-border bg-card px-3.5 py-3">
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-acento" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="text-sm leading-relaxed text-foreground/90">{children}</div>
        <button
          type="button"
          onClick={onOcultar}
          className="-mb-1 -ml-2 mt-1 min-h-9 rounded-lg px-2 text-xs font-semibold text-acento hover:bg-accent"
        >
          Entendido, ocultar
        </button>
      </div>
    </div>
  )
}

/** Explicación suelta (pantallas sin encabezado, como Vender). */
export function ExplicacionSuelta({ clave, children }: { clave: string; children: ReactNode }) {
  const [oculta, setOculta] = useAyudaOculta(clave)
  if (oculta) return null
  return <Explicacion onOcultar={() => setOculta(true)}>{children}</Explicacion>
}

/** Botón de recorrido guiado: mismo lugar y forma en todas las pantallas. */
export function BotonRecorrido({ compacto = false, onAbrir }: { compacto?: boolean; onAbrir?: () => void }) {
  const { pathname } = useLocation()
  return (
    <button
      type="button"
      onClick={() => {
        onAbrir?.()
        // deja que la explicación aparezca antes de medir los pasos
        window.setTimeout(() => void iniciarRecorrido(pathname, true), 60)
      }}
      aria-label="Recorrido de esta pantalla"
      title="Recorrido de esta pantalla"
      className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-acento hover:bg-accent"
    >
      <Compass className="size-4" />
      <span className={cn(compacto && "sr-only sm:not-sr-only")}>Recorrido</span>
    </button>
  )
}

export function PageHeader({
  titulo,
  subtitulo,
  accion,
  ayuda,
}: {
  titulo: string
  subtitulo?: ReactNode
  accion?: ReactNode
  /** qué es esta pantalla y para qué sirve, en palabras simples */
  ayuda?: ReactNode
}) {
  const { pathname } = useLocation()
  const [oculta, setOculta] = useAyudaOculta(titulo)
  // la primera vez en esta pantalla, el recorrido arranca solo
  useRecorridoPrimeraVez(pathname, true)
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-2 pt-1">
        <div className="min-w-min flex-1">
          <h1 className="titular text-[1.75rem] leading-tight text-foreground">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-sm text-muted-foreground">{subtitulo}</p>}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <BotonRecorrido compacto={!!accion} onAbrir={() => setOculta(false)} />
          {accion}
        </div>
      </div>
      {ayuda && !oculta && <Explicacion onOcultar={() => setOculta(true)}>{ayuda}</Explicacion>}
    </>
  )
}

export function Pagina({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-3xl flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out fill-mode-backwards",
        className,
      )}
    >
      {children}
    </div>
  )
}

export function Vacio({ icono, titulo, texto, children }: { icono?: ReactNode; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className={cn(panelClass, "flex flex-col items-center gap-2 border-dashed px-6 py-10 text-center")}>
      {icono && <div className="flex size-12 items-center justify-center rounded-full ring-1 ring-primary/40 text-acento">{icono}</div>}
      <p className="text-base font-semibold text-foreground">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-muted-foreground">{texto}</p>}
      {children}
    </div>
  )
}

export function Etiqueta({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-muted-foreground">
      {children}
    </label>
  )
}

export function Dato({ titulo, valor, color, pequeño }: { titulo: string; valor: ReactNode; color?: string; pequeño?: boolean }) {
  return (
    <div className={cn(panelClass, "p-3.5")}>
      <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
      <p className={cn("cifra mt-1 truncate font-semibold text-foreground", pequeño ? "text-base" : "text-xl", color)}>{valor}</p>
    </div>
  )
}
