import { PencilLine } from "lucide-react"

export function BotonCorregir({ onClick, texto = "Corregir" }: { onClick: () => void; texto?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-center gap-1 rounded-xl min-h-11 px-2.5 py-2 text-sm font-semibold text-[var(--acento)] hover:bg-accent"
    >
      <PencilLine className="size-4" /> {texto}
    </button>
  )
}
