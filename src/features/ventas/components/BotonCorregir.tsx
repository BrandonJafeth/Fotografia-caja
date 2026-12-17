import { PencilLine } from "lucide-react"

export function BotonCorregir({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-acento hover:bg-accent"
    >
      <PencilLine className="size-4" /> Corregir
    </button>
  )
}
