import type { OpCorreccion, OpVenta } from "@/shared/offline/outbox"
import type { MetodoPago, Venta } from "@/shared/types/database.types"

export type VentaServidor = Pick<
  Venta,
  "id" | "turno_id" | "lugar_id" | "cantidad" | "total" | "metodo" | "vendida_en" | "anulada" | "motivo_anulacion" | "cajero_id"
> & {
  /** falta en lo guardado en el teléfono antes de traer este dato */
  anulada_por?: string | null
}

/** subida = está en el servidor; pendiente/error = solo en este teléfono */
export type EstadoVenta = "subida" | "pendiente" | "error"

export interface VentaVista {
  id: string
  turno_id: string
  lugar_id: string
  cantidad: number
  total: number
  metodo: MetodoPago
  vendida_en: string
  anulada: boolean
  motivo_anulacion: string | null
  estado: EstadoVenta
  error?: string
  /** quién la vendió */
  cajero_id: string | null
  /** quién la anuló o corrigió */
  anulada_por?: string | null
  /** true si tiene una corrección esperando subir (no se puede volver a corregir aún) */
  corrigiendo?: boolean
}

export interface Totales {
  ventas: number
  fotos: number
  total: number
  efectivo: number
  sinpe: number
  pendientes: number
}

export const MOTIVO_CORRECCION_LOCAL = "Corrección o anulación por subir"

function deOp(op: OpVenta, estado: EstadoVenta): VentaVista {
  return {
    id: op.datos.id,
    turno_id: op.datos.turno_id,
    lugar_id: op.extra.lugar_id,
    cantidad: op.datos.cantidad,
    total: op.extra.total,
    metodo: op.datos.metodo,
    vendida_en: op.datos.vendida_en,
    anulada: false,
    motivo_anulacion: null,
    estado,
    error: op.error,
    cajero_id: op.usuario_id,
  }
}

function deCorreccion(op: OpCorreccion, vendedor: string | null): VentaVista {
  return {
    id: op.datos.p_nueva,
    turno_id: op.extra.turno_id,
    lugar_id: op.extra.lugar_id,
    cantidad: op.datos.p_cantidad,
    total: op.extra.total,
    metodo: op.datos.p_metodo,
    vendida_en: op.extra.vendida_en,
    anulada: false,
    motivo_anulacion: null,
    estado: "pendiente",
    cajero_id: vendedor,
  }
}

/**
 * Une lo del servidor con lo que está en la cola local (sin duplicar por id).
 * Una corrección pendiente muestra la venta vieja como anulada y la nueva como pendiente,
 * así los totales ya cuadran antes de subir.
 */
export function unirVentas(
  servidor: VentaServidor[],
  pendientes: OpVenta[],
  errores: OpVenta[],
  filtro: (op: { turno_id: string; vendida_en: string; usuario_id: string }) => boolean,
  correcciones: OpCorreccion[] = [],
): VentaVista[] {
  const ids = new Set(servidor.map((v) => v.id))
  const porVenta = new Map(correcciones.map((c) => [c.datos.p_venta, c]))
  const deVenta = (o: OpVenta) => ({ turno_id: o.datos.turno_id, vendida_en: o.datos.vendida_en, usuario_id: o.usuario_id })
  const deCorr = (o: OpCorreccion) => ({ turno_id: o.extra.turno_id, vendida_en: o.extra.vendida_en, usuario_id: o.usuario_id })

  // Corregir no cambia de quién es la venta (el servidor también la deja a nombre de quien la hizo)
  const vendedorDe = (o: OpCorreccion) =>
    servidor.find((v) => v.id === o.datos.p_venta)?.cajero_id ??
    [...pendientes, ...errores].find((p) => p.datos.id === o.datos.p_venta)?.usuario_id ??
    null

  const locales = [
    ...pendientes.filter((o) => filtro(deVenta(o))).map((o) => deOp(o, "pendiente")),
    ...errores.filter((o) => filtro(deVenta(o))).map((o) => deOp(o, "error")),
    ...correcciones.filter((o) => o.datos.p_cantidad > 0 && filtro(deCorr(o))).map((o) => deCorreccion(o, vendedorDe(o))),
  ].filter((v) => !ids.has(v.id))

  const remotas: VentaVista[] = servidor.map((v) => ({ ...v, estado: "subida" }))
  // Una corrección/anulación por subir marca la venta (subida o todavía en la cola) como anulada
  const marcar = (v: VentaVista): VentaVista =>
    !porVenta.has(v.id)
      ? v
      : { ...v, anulada: true, motivo_anulacion: v.anulada ? v.motivo_anulacion : MOTIVO_CORRECCION_LOCAL, corrigiendo: true }
  // La corregida conserva la hora de la original: a igual hora, la vigente va arriba
  // (si no, el orden queda al azar y parece que la corrección "solo anuló")
  return [...locales, ...remotas]
    .map(marcar)
    .sort((a, b) => b.vendida_en.localeCompare(a.vendida_en) || Number(a.anulada) - Number(b.anulada))
}

export function calcularTotales(ventas: VentaVista[]): Totales {
  const t: Totales = { ventas: 0, fotos: 0, total: 0, efectivo: 0, sinpe: 0, pendientes: 0 }
  for (const v of ventas) {
    if (v.anulada || v.estado === "error") continue
    t.ventas++
    t.fotos += v.cantidad
    t.total += v.total
    if (v.metodo === "efectivo") t.efectivo += v.total
    else t.sinpe += v.total
    if (v.estado === "pendiente") t.pendientes++
  }
  return t
}

/** Totales de cada persona que vendió, de más a menos. */
export function porVendedor(ventas: VentaVista[]): (Totales & { cajero_id: string | null })[] {
  const m = new Map<string | null, VentaVista[]>()
  for (const v of ventas) if (!v.anulada) m.set(v.cajero_id, [...(m.get(v.cajero_id) ?? []), v])
  return [...m].map(([cajero_id, suyas]) => ({ cajero_id, ...calcularTotales(suyas) })).sort((a, b) => b.total - a.total)
}

/**
 * Se puede corregir/anular si no está anulada ni tiene otra corrección esperando subir.
 * Las rechazadas por el servidor ("con error") no existen allá: se reintentan o descartan.
 */
export function sePuedeCorregir(v: VentaVista) {
  return !v.anulada && !v.corrigiendo && v.estado !== "error"
}

/**
 * Qué venta se abre cuando el super admin toca "Corregir" en una anulada:
 * - corregida → la vigente que la reemplazó (las correcciones conservan turno y hora);
 * - anulada sin más → ella misma, para volver a ponerla (SQL 005; solo super admin).
 * null = no hay nada que hacer (o ya va una corrección en camino).
 */
export function corregibleDeAnulada(v: VentaVista, ventas: VentaVista[]): VentaVista | null {
  if (!v.anulada) return null
  const hora = new Date(v.vendida_en).getTime()
  const vigente = ventas.find((x) => !x.anulada && x.turno_id === v.turno_id && new Date(x.vendida_en).getTime() === hora)
  if (vigente) return sePuedeCorregir(vigente) ? vigente : null
  return fueCorregida(v) || v.corrigiendo || v.estado !== "subida" ? null : v
}

/** La venta se anuló porque se corrigió (hay otra que la reemplaza), no se anuló sin más. */
export const fueCorregida = (v: Pick<VentaVista, "anulada" | "motivo_anulacion" | "corrigiendo">) =>
  v.anulada && (!!v.corrigiendo || (v.motivo_anulacion ?? "").startsWith("Corregida"))
