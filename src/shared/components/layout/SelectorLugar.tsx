import { MapPin } from "lucide-react"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { useSesionStore } from "@/features/auth/store/useSesionStore"

/** Super admin: "Todos" o un lugar. Los demás ven su lugar fijo. */
export function SelectorLugar() {
  const perfil = useSesionStore((s) => s.perfil)
  const lugarPropio = useSesionStore((s) => s.lugar)
  const seleccionado = useSesionStore((s) => s.lugarSeleccionado)
  const setSeleccionado = useSesionStore((s) => s.setLugarSeleccionado)
  const esSuper = perfil?.rol === "super_admin"
  const { data: lugares = [] } = useLugares(esSuper)

  if (!esSuper) {
    return lugarPropio ? (
      <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-foreground/85">
        <MapPin className="size-4 shrink-0 text-acento" />
        <span className="truncate">{lugarPropio.nombre}</span>
      </span>
    ) : null
  }

  return (
    <label className="flex min-w-0 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5">
      <MapPin className="size-4 shrink-0 text-acento" />
      <span className="sr-only">Lugar</span>
      <select
        value={seleccionado ?? ""}
        onChange={(e) => setSeleccionado(e.target.value || null)}
        className="min-w-0 max-w-[9.5rem] truncate bg-transparent text-sm font-semibold text-foreground outline-none sm:max-w-[14rem]"
      >
        <option value="">Todos los lugares</option>
        {lugares.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nombre}
            {l.activo ? "" : " (inactivo)"}
          </option>
        ))}
      </select>
    </label>
  )
}
