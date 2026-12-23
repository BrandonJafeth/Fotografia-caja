import type { VentaVista } from "@/features/ventas/unirVentas"
import type { CierreCaja } from "@/shared/types/database.types"

type Cierre = Pick<CierreCaja, "turno_id" | "cajero_id" | "turno_completo">

/**
 * El cierre que deja a esta persona sin vender en ese turno: el de la caja completa (lo haya
 * contado quien sea) o uno propio de antes del SQL 007, cuando cada uno cerraba lo suyo.
 */
export function cierreDeCaja<T extends Cierre>(cierres: T[], turnoId: string | null, perfilId: string | null) {
  return cierres.find((c) => c.turno_id === turnoId && (c.turno_completo || c.cajero_id === perfilId))
}

/** Agrega o reemplaza un cierre en una lista ya guardada en el teléfono. */
export function conCierre<T extends Pick<CierreCaja, "id">>(lista: T[], nuevo: T): T[] {
  return [nuevo, ...lista.filter((c) => c.id !== nuevo.id)]
}

/**
 * Turnos con ventas → cuántas cosas faltan por subir en cada uno.
 * Cuenta también las anulaciones en cola: si se cierra antes, lo esperado sale mal.
 */
export function porSubirPorTurno(ventas: VentaVista[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const v of ventas) {
    if (v.anulada) {
      if (!v.corrigiendo) continue
      // corregida: ya se cuenta la que la reemplaza
      if (ventas.some((x) => !x.anulada && x.turno_id === v.turno_id && x.vendida_en === v.vendida_en)) continue
    }
    m.set(v.turno_id, (m.get(v.turno_id) ?? 0) + (v.estado !== "subida" || v.corrigiendo ? 1 : 0))
  }
  return m
}
