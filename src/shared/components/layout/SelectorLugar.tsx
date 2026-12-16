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
      <span className="flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-gray-700 dark:text-white/80">
        <MapPin className="size-4 shrink-0 text-[#708C3E] dark:text-[#A7D878]" />
        <span className="truncate">{lugarPropio.nombre}</span>
      </span>
    ) : null
  }

  return (
    <label className="flex min-w-0 items-center gap-1.5 rounded-xl border border-border/60 bg-white/70 px-2.5 py-1.5 dark:bg-white/5">
      <MapPin className="size-4 shrink-0 text-[#708C3E] dark:text-[#A7D878]" />
      <span className="sr-only">Lugar</span>
      <select
        value={seleccionado ?? ""}
        onChange={(e) => setSeleccionado(e.target.value || null)}
        className="min-w-0 max-w-[9.5rem] truncate bg-transparent text-sm font-semibold text-gray-800 outline-none dark:text-white sm:max-w-[14rem]"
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
