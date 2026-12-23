import type { PaquetePrecio } from "@/features/precios/calcularPrecio"

/** Una línea de la lista de precios mientras se edita (texto, como lo escribe la persona). */
export interface FilaPrecio {
  clave: string
  cantidad: string
  precio: string
}

export const num = (s: string) => Math.max(0, Math.floor(Number(s.replace(/\D/g, ""))) || 0)
const fotos = (n: number) => `${n} ${n === 1 ? "foto" : "fotos"}`
const vacia = (f: FilaPrecio) => !num(f.cantidad) && !num(f.precio)

export function aFilas(paquetes: PaquetePrecio[]): FilaPrecio[] {
  return paquetes
    .filter((p) => p.activo)
    .sort((a, b) => a.cantidad - b.cantidad)
    .map((p) => ({ clave: `p${p.cantidad}`, cantidad: String(p.cantidad), precio: String(p.precio) }))
}

/** Líneas completas → paquetes con los que se cobra. Las líneas en blanco no cuentan. */
export function aPaquetes(filas: FilaPrecio[]): PaquetePrecio[] {
  return filas
    .filter((f) => num(f.cantidad) > 0 && num(f.precio) > 0)
    .map((f) => ({ cantidad: num(f.cantidad), precio: num(f.precio), activo: true }))
}

/** Qué está mal en la lista, dicho para arreglarlo. null = todo bien. */
export function errorEnFilas(filas: FilaPrecio[]): string | null {
  const vistas = new Set<number>()
  for (const f of filas) {
    if (vacia(f)) continue
    const n = num(f.cantidad)
    if (!n) return "Hay una línea sin cantidad de fotos. Escribila o quitá la línea."
    if (n > 500) return "Lo máximo por línea son 500 fotos."
    if (!num(f.precio)) return `Falta el precio de ${fotos(n)}.`
    if (vistas.has(n)) return `${fotos(n)} está dos veces en la lista. Quitá una.`
    vistas.add(n)
  }
  return null
}

/**
 * Lo que hay que mandar para que el lugar quede con esta lista: las líneas de la lista
 * activas, y lo que ya no está, desactivado (no se borra). Solo lo que cambió.
 */
export function cambiosPaquetes(actuales: PaquetePrecio[], lista: PaquetePrecio[]): PaquetePrecio[] {
  const antes = new Map(actuales.map((p) => [p.cantidad, p]))
  const quedan = new Set(lista.map((p) => p.cantidad))
  return [
    ...lista.filter((p) => {
      const a = antes.get(p.cantidad)
      return !a || !a.activo || a.precio !== p.precio
    }),
    ...actuales
      .filter((p) => p.activo && !quedan.has(p.cantidad))
      .map((p) => ({ cantidad: p.cantidad, precio: p.precio, activo: false })),
  ]
}

/** Primera cantidad que no está en la lista y es menor que la más grande (ej. hay 1, 2 y 4 → 3). */
export function primeraFaltante(lista: PaquetePrecio[]): number | null {
  const hay = new Set(lista.map((p) => p.cantidad))
  const mayor = Math.max(0, ...hay)
  for (let n = 1; n < mayor; n++) if (!hay.has(n)) return n
  return null
}
