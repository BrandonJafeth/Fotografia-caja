/** Cuántos lugares caben como botones arriba (envuelven en 2 filas como mucho a 360 px). */
export const MAX_A_LA_VISTA = 3

interface LugarMin {
  id: string
  nombre: string
  activo: boolean
}

/**
 * Qué lugares mostrar como botones en la barra del super admin.
 * Ahorra tiempo: arriba van solo los lugares donde HOY hay trabajo (turno abierto),
 * el más reciente primero, y el que está elegido aunque no tenga turno.
 * Si hay pocos lugares activos, van todos. El resto queda en "Otro lugar".
 */
export function lugaresALaVista<L extends LugarMin>(
  lugares: L[],
  turnosAbiertos: { lugar_id: string; abierto_en: string }[],
  seleccionado: string | null,
  max = MAX_A_LA_VISTA,
): { visibles: L[]; quedan: number } {
  const activos = lugares.filter((l) => l.activo)
  const elegido = lugares.find((l) => l.id === seleccionado)

  let candidatos: L[]
  if (activos.length <= max) {
    candidatos = activos
  } else {
    // último turno abierto por lugar → los de trabajo más reciente primero
    const reciente = new Map<string, number>()
    for (const t of turnosAbiertos) {
      const ms = new Date(t.abierto_en).getTime()
      if (ms > (reciente.get(t.lugar_id) ?? 0)) reciente.set(t.lugar_id, ms)
    }
    candidatos = activos.filter((l) => reciente.has(l.id)).sort((a, b) => reciente.get(b.id)! - reciente.get(a.id)!)
  }

  // el elegido siempre a la vista, primero si no venía
  if (elegido && !candidatos.some((l) => l.id === elegido.id)) candidatos = [elegido, ...candidatos]
  else if (elegido) candidatos = [elegido, ...candidatos.filter((l) => l.id !== elegido.id)]

  const visibles = candidatos.slice(0, max)
  const total = new Set([...activos.map((l) => l.id), ...(elegido ? [elegido.id] : [])]).size
  return { visibles, quedan: total - visibles.length }
}
