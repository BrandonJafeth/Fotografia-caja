import type { ReactNode } from "react"
import { cn } from "@/shared/utils"
import { panelClass } from "./estilos"

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn(panelClass, "p-4", className)}>{children}</div>
}

export function PageHeader({ titulo, subtitulo, accion }: { titulo: string; subtitulo?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-tight text-gray-900 dark:text-white">{titulo}</h1>
        {subtitulo && <p className="mt-0.5 text-sm text-gray-500 dark:text-white/50">{subtitulo}</p>}
      </div>
      {accion}
    </div>
  )
}

export function Pagina({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-3xl flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-backwards",
        className,
      )}
    >
      {children}
    </div>
  )
}

export function Vacio({ icono, titulo, texto, children }: { icono?: ReactNode; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className={cn(panelClass, "flex flex-col items-center gap-2 px-6 py-10 text-center")}>
      {icono && (
        <div className="flex size-12 items-center justify-center rounded-full bg-[#708C3E]/10 text-[#708C3E] dark:text-[#A7D878]">
          {icono}
        </div>
      )}
      <p className="text-base font-semibold text-gray-800 dark:text-gray-100">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-gray-500 dark:text-white/50">{texto}</p>}
      {children}
    </div>
  )
}

export function Etiqueta({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-white/70">
      {children}
    </label>
  )
}

export function Dato({ titulo, valor, color, pequeño }: { titulo: string; valor: ReactNode; color?: string; pequeño?: boolean }) {
  return (
    <div className={cn(panelClass, "p-3.5")}>
      <p className="text-xs font-semibold text-gray-500 dark:text-white/45">{titulo}</p>
      <p className={cn("mt-1 truncate font-bold tracking-tight text-gray-900 dark:text-white", pequeño ? "text-base" : "text-xl", color)}>
        {valor}
      </p>
    </div>
  )
}
