/** Cómo quedó el conteo: diferencia = contado − esperado. */
export type Cuadre = { tipo: "cuadra" } | { tipo: "sobra" | "falta"; monto: number }

export function cuadre(diferencia: number): Cuadre {
  if (diferencia === 0) return { tipo: "cuadra" }
  return diferencia > 0 ? { tipo: "sobra", monto: diferencia } : { tipo: "falta", monto: -diferencia }
}
