import { Etiqueta } from "@/shared/components/app/Panel"
import { campoClass, pildora } from "@/shared/components/app/estilos"
import { cn } from "@/shared/utils"
import type { ValoresCierre } from "../utils/valoresEstimado"

/** Lo que de verdad pasó: de esto aprende el estimado del próximo evento. */
export function CamposCierre({ id, valores, onCambio, esperadas }: { id: string; valores: ValoresCierre; onCambio: (v: ValoresCierre) => void; esperadas: number | null }) {
  return (
    <div className="grid gap-4">
      <div>
        <Etiqueta htmlFor={`${id}-llegaron`}>¿Cuántos niños o graduados llegaron? Más o menos</Etiqueta>
        <input
          id={`${id}-llegaron`}
          inputMode="numeric"
          autoComplete="off"
          value={valores.llegaron}
          onChange={(e) => onCambio({ ...valores, llegaron: e.target.value.replace(/\D/g, "").slice(0, 5) })}
          placeholder={esperadas ? `Se esperaban ${esperadas}` : "Si no sabés, dejalo vacío"}
          className={campoClass}
        />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-muted-foreground">¿Se acabó el papel antes de terminar?</p>
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={valores.agotado === v}
              onClick={() => onCambio({ ...valores, agotado: valores.agotado === v ? null : v })}
              className={cn(pildora(valores.agotado === v), "min-h-11 px-1")}
            >
              {v ? "Sí, faltó" : "No, alcanzó"}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
