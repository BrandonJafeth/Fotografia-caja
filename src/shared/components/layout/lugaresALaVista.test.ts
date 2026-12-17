import { describe, expect, it } from "vitest"
import { lugaresALaVista } from "./lugaresALaVista"

const L = (n: number, activo = true) => ({ id: "l" + n, nombre: "Lugar " + n, activo })
const T = (n: number, horasAtras: number) => ({ lugar_id: "l" + n, abierto_en: new Date(Date.UTC(2026, 0, 1, 12 - horasAtras)).toISOString() })
const ids = (r: { visibles: { id: string }[] }) => r.visibles.map((l) => l.id)

describe("lugaresALaVista", () => {
  it("pocos lugares: todos a la vista, sin 'Otro lugar'", () => {
    const r = lugaresALaVista([L(1), L(2), L(3)], [], null)
    expect(ids(r)).toEqual(["l1", "l2", "l3"])
    expect(r.quedan).toBe(0)
  })

  it("20 lugares: solo los que tienen turno abierto, el más reciente primero", () => {
    const lugares = Array.from({ length: 20 }, (_, i) => L(i + 1))
    const r = lugaresALaVista(lugares, [T(7, 5), T(12, 1), T(3, 3)], null)
    expect(ids(r)).toEqual(["l12", "l3", "l7"])
    expect(r.quedan).toBe(17)
  })

  it("nunca más de 3 aunque haya muchos turnos abiertos", () => {
    const lugares = Array.from({ length: 20 }, (_, i) => L(i + 1))
    const r = lugaresALaVista(lugares, [T(1, 1), T(2, 2), T(3, 3), T(4, 4), T(5, 5)], null)
    expect(r.visibles).toHaveLength(3)
    expect(r.quedan).toBe(17)
  })

  it("el lugar elegido siempre está, primero, aunque no tenga turno", () => {
    const lugares = Array.from({ length: 10 }, (_, i) => L(i + 1))
    const r = lugaresALaVista(lugares, [T(2, 1), T(3, 2), T(4, 3)], "l9")
    expect(ids(r)).toEqual(["l9", "l2", "l3"])
  })

  it("sin turnos y muchos lugares: solo 'Todos' + 'Otro lugar'", () => {
    const lugares = Array.from({ length: 8 }, (_, i) => L(i + 1))
    const r = lugaresALaVista(lugares, [], null)
    expect(r.visibles).toEqual([])
    expect(r.quedan).toBe(8)
  })

  it("ignora lugares inactivos salvo si es el elegido", () => {
    const r = lugaresALaVista([L(1), L(2, false), L(3)], [], "l2")
    expect(ids(r)).toEqual(["l2", "l1", "l3"])
  })
})
