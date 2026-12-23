import { describe, expect, it } from "vitest"
import { aFilas, aPaquetes, cambiosPaquetes, errorEnFilas, primeraFaltante } from "./listaPrecios"

const p = (cantidad: number, precio: number, activo = true) => ({ cantidad, precio, activo })
const f = (cantidad: string, precio: string) => ({ clave: cantidad, cantidad, precio })

describe("lista de precios", () => {
  it("muestra solo lo activo, en orden, y vuelve igual", () => {
    const filas = aFilas([p(4, 10000), p(1, 3000), p(2, 6000, false)])
    expect(filas.map((x) => x.cantidad)).toEqual(["1", "4"])
    expect(aPaquetes(filas)).toEqual([p(1, 3000), p(4, 10000)])
  })
  it("manda solo lo que cambió; lo quitado se desactiva y lo repuesto se activa", () => {
    const actuales = [p(1, 3000), p(2, 6000), p(3, 9000), p(5, 12000, false)]
    expect(cambiosPaquetes(actuales, [p(1, 3000), p(2, 5000), p(5, 12000)])).toEqual([p(2, 5000), p(5, 12000), p(3, 9000, false)])
    expect(cambiosPaquetes(actuales, [p(1, 3000), p(2, 6000), p(3, 9000)])).toEqual([])
  })
  it("explica qué falta", () => {
    expect(errorEnFilas([f("1", "3000"), f("", "")])).toBeNull()
    expect(errorEnFilas([f("4", "")])).toMatch(/Falta el precio de 4 fotos/)
    expect(errorEnFilas([f("", "500")])).toMatch(/sin cantidad/)
    expect(errorEnFilas([f("2", "1"), f("2", "3")])).toMatch(/dos veces/)
  })
  it("encuentra la cantidad que no está en la lista", () => {
    expect(primeraFaltante([p(1, 1), p(2, 1), p(4, 1)])).toBe(3)
    expect(primeraFaltante([p(1, 1), p(2, 1)])).toBeNull()
    expect(primeraFaltante([])).toBeNull()
  })
})
