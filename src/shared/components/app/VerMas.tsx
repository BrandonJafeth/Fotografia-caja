import { ChevronDown } from "lucide-react"

/** Botón al final de una lista larga: dibuja la siguiente tanda. */
export function VerMas({ quedan, paso = 100, onClick }: { quedan: number; paso?: number; onClick: () => void }) {
  if (quedan <= 0) return null
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-acento transition hover:border-primary/50"
    >
      <ChevronDown className="size-4" />
      Ver {Math.min(paso, quedan)} más <span className="font-normal text-muted-foreground">· quedan {quedan}</span>
    </button>
  )
}
