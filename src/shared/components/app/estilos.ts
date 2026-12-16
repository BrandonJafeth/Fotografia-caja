import { cn } from "@/shared/utils"

export const panelClass =
  "rounded-2xl border border-border/50 bg-white/60 dark:bg-white/5 backdrop-blur-md"

export const botonPrimario =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-[#5B732E] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4D6228] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"

export const botonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-2xl border border-border/60 bg-white/70 dark:bg-white/5 px-4 py-3 text-sm font-semibold text-gray-800 dark:text-white transition hover:bg-white dark:hover:bg-white/10 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"

export const campoClass =
  "w-full rounded-2xl border border-border/60 bg-white/70 dark:bg-white/5 px-4 py-3 text-base text-gray-900 dark:text-white outline-none transition focus:border-[#708C3E] focus:ring-2 focus:ring-[#708C3E]/20"

export const pildora = (activo: boolean) =>
  cn(
    "rounded-xl px-4 py-2 text-sm font-semibold transition",
    activo
      ? "bg-[#708C3E]/15 text-[#708C3E] dark:bg-[#A7D878]/15 dark:text-[#A7D878]"
      : "text-gray-500 hover:text-gray-800 dark:text-white/45 dark:hover:text-white/70",
  )

export const textoVerde = "text-[#6FA36A] dark:text-[#A7D878]"
export const textoNaranja = "text-[#E9A03B] dark:text-[#F0A94A]"

