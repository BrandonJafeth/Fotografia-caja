import { cn } from "@/shared/utils"

export const panelClass = "rounded-2xl border border-border bg-card"

export const botonPrimario =
  "btn-primario inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"

export const botonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-3 text-sm font-semibold text-foreground transition hover:border-primary/50 active:scale-[0.98] disabled:cursor-not-allowed disabled:text-muted-foreground"

export const campoClass =
  "w-full rounded-xl border border-input bg-background px-4 py-3 text-base text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/25"

/** Chip de opción (rol, método de pago, filtro). Activo = aro dorado. */
export const pildora = (activo: boolean) =>
  cn(
    "rounded-lg px-4 py-2 text-sm font-semibold transition",
    activo
      ? "bg-primary/15 text-acento ring-1 ring-inset ring-primary/60"
      : "text-muted-foreground hover:text-foreground",
  )

export const textoVerde = "text-exito"
export const textoNaranja = "text-aviso"
/** Plata: verde solo lo que se ganó, naranja lo que se gastó, rojo la pérdida. Lo vendido va en el color del texto. */
export const textoGanancia = textoVerde
export const textoGasto = textoNaranja
export const textoPerdida = "text-destructive"
export const textoAcento = "text-acento"
