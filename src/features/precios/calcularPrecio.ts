import type { ModoExtra } from "@/shared/types/database.types"

export interface ReglasPrecio {
  precio_foto: number
  precio_extra: number
  modo_extra: ModoExtra
}

export interface PaquetePrecio {
  cantidad: number
  precio: number
  activo: boolean
}

/**
 * Misma lógica que public.precio_fotos() en SQL:
 * - Paquete exacto (activo) si existe.
 * - Sin paquetes, o cantidad menor al paquete mayor → cantidad × precio_foto.
 * - Mayor que el paquete mayor:
 *     por_foto          → precio del mayor + extra × precio_extra
 *     repetir_paquetes  → paquetes mayores completos + precio del resto (recursivo)
 */
export function calcularPrecio(lugar: ReglasPrecio, paquetes: PaquetePrecio[], cantidad: number): number {
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new Error("Cantidad inválida")
  }
  const activos = paquetes.filter((p) => p.activo)

  const exacto = activos.find((p) => p.cantidad === cantidad)
  if (exacto) return exacto.precio

  const mayor = activos.reduce<PaquetePrecio | null>(
    (max, p) => (max === null || p.cantidad > max.cantidad ? p : max),
    null,
  )

  if (!mayor || cantidad < mayor.cantidad) {
    return cantidad * lugar.precio_foto
  }

  if (lugar.modo_extra === "por_foto") {
    return mayor.precio + (cantidad - mayor.cantidad) * lugar.precio_extra
  }

  const resto = cantidad % mayor.cantidad
  const completos = Math.floor(cantidad / mayor.cantidad)
  return completos * mayor.precio + (resto === 0 ? 0 : calcularPrecio(lugar, paquetes, resto))
}
