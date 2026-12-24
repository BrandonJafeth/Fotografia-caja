import type { Turno } from "@/shared/types/database.types"
import type { VentaVista } from "./unirVentas"

/** Cambios que una persona le hizo a sus propias ventas (anular, bajar fotos, pasar a SINPE). */
export interface CambiosPropios {
  cajero_id: string
  /** ventas distintas que tocó */
  ventas: number
  /** efectivo que dejó de tener que entregar por esos cambios */
  menosEfectivo: number
}

/**
 * Quien vende puede corregir lo suyo antes de cerrar la caja, y eso baja el efectivo esperado:
 * la caja "cuadra" aunque falte plata. No es prueba de nada, solo lo que conviene preguntar.
 * Las correcciones conservan turno y hora, así que misma hora + misma persona = la misma venta.
 */
export function cambiosPropios(ventas: VentaVista[], yo: string | null): CambiosPropios[] {
  const efectivo = (v: VentaVista) => (v.metodo === "efectivo" ? v.total : 0)
  const grupos = new Map<string, VentaVista[]>()
  for (const v of ventas) {
    if (!v.cajero_id || v.cajero_id === yo || v.estado !== "subida") continue
    const clave = `${v.cajero_id}|${new Date(v.vendida_en).getTime()}`
    grupos.set(clave, [...(grupos.get(clave) ?? []), v])
  }
  const m = new Map<string, CambiosPropios>()
  for (const grupo of grupos.values()) {
    const suyas = grupo.filter((v) => v.anulada && v.anulada_por === v.cajero_id)
    if (suyas.length === 0) continue
    const id = suyas[0].cajero_id!
    const vigente = grupo.filter((v) => !v.anulada).reduce((s, v) => s + efectivo(v), 0)
    const c = m.get(id) ?? { cajero_id: id, ventas: 0, menosEfectivo: 0 }
    c.ventas++
    c.menosEfectivo += Math.max(0, Math.max(...suyas.map(efectivo)) - vigente)
    m.set(id, c)
  }
  return [...m.values()].sort((a, b) => b.menosEfectivo - a.menosEfectivo)
}

type Papel = Pick<Turno, "id" | "evento_id" | "abierto_en" | "papel_inicial" | "papel_sucio" | "papel_final">

export interface SenalesPapel {
  /** hojas que faltan contra lo vendido: pudieron ser fotos cobradas sin anotar */
  faltan: number
  /** hojas malas, solo si son muchas para lo que se imprimió */
  malas: { hojas: number; impresas: number } | null
  /** el turno anterior del mismo evento dejó más papel del que este dijo recibir */
  recibido: { dejaron: number; empezo: number } | null
}

const MINIMO_MALAS = 5
const PARTE_MALAS = 0.1

export function senalesPapel(turno: Papel, turnos: Papel[], fotos: number): SenalesPapel {
  const { papel_inicial: inicial, papel_final: final, papel_sucio: sucio } = turno
  const completo = inicial !== null && final !== null
  const impresas = completo ? inicial - final : 0
  const anterior = turnos
    .filter((t) => t.evento_id === turno.evento_id && t.id !== turno.id && t.abierto_en < turno.abierto_en)
    .sort((a, b) => b.abierto_en.localeCompare(a.abierto_en))[0]
  const dejaron = anterior?.papel_final ?? null
  return {
    faltan: completo ? Math.max(0, impresas - fotos - sucio) : 0,
    malas: completo && sucio >= MINIMO_MALAS && sucio > impresas * PARTE_MALAS ? { hojas: sucio, impresas } : null,
    recibido: inicial !== null && dejaron !== null && inicial < dejaron ? { dejaron, empezo: inicial } : null,
  }
}
