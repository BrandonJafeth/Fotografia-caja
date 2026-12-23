/** Cuántos lugares caben como botones en una sola fila (computadora). */
export const MAX_A_LA_VISTA = 3

interface LugarMin {
  id: string
  nombre: string
  activo: boolean
}

/**
 * Lugares con un evento abierto: es donde hay trabajo, los únicos que van a la vista.
 * Primero los que están vendiendo ahora (turno abierto, el más reciente antes);
 * después los del evento más cercano a hoy (uno de hace meses sin cerrar queda al final).
 */
export function lugaresConEvento<L extends LugarMin>(
  lugares: L[],
  eventosAbiertos: { lugar_id: string; fecha: string }[],
  turnosAbiertos: { lugar_id: string; abierto_en: string }[],
  hoy: string,
): L[] {
  const turno = new Map<string, number>()
  for (const t of turnosAbiertos) turno.set(t.lugar_id, Math.max(turno.get(t.lugar_id) ?? 0, Date.parse(t.abierto_en)))
  const dias = new Map<string, number>()
  for (const e of eventosAbiertos) {
    const d = Math.abs(Date.parse(e.fecha) - Date.parse(hoy))
    dias.set(e.lugar_id, Math.min(dias.get(e.lugar_id) ?? Infinity, d))
  }
  return lugares
    .filter((l) => turno.has(l.id) || (l.activo && dias.has(l.id)))
    .sort(
      (a, b) =>
        (turno.get(b.id) ?? 0) - (turno.get(a.id) ?? 0) || (dias.get(a.id) ?? 0) - (dias.get(b.id) ?? 0) || a.nombre.localeCompare(b.nombre),
    )
}

/** Los que caben en la fila. El elegido siempre está; si no cabía, ocupa el último puesto (los demás no se mueven). */
export function lugaresALaVista<L extends LugarMin>(conEvento: L[], elegido: L | null, max = MAX_A_LA_VISTA): L[] {
  const primeros = conEvento.slice(0, max)
  if (!elegido || primeros.some((l) => l.id === elegido.id)) return primeros
  return [...primeros.slice(0, max - 1), elegido]
}
