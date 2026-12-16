import type { ReactNode } from "react"
import { cn } from "@/shared/utils"
import { panelClass } from "./estilos"

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn(panelClass, "p-4", className)}>{children}</div>
}

export function PageHeader({ titulo, subtitulo, accion }: { titulo: string; subtitulo?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 pt-1">
      <div className="min-w-0">
        <h1 className="titular truncate text-[1.75rem] leading-tight text-foreground">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-muted-foreground">{subtitulo}</p>}
      </div>
      {accion}
    </div>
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
