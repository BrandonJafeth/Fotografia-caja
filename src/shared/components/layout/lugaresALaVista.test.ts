import { describe, expect, it } from "vitest"
import { lugaresALaVista, lugaresConEvento } from "./lugaresALaVista"

const HOY = "2026-01-10"
const L = (n: number, activo = true) => ({ id: "l" + n, nombre: "Lugar " + String(n).padStart(2, "0"), activo })
const T = (n: number, horasAtras: number) => ({ lugar_id: "l" + n, abierto_en: new Date(Date.UTC(2026, 0, 10, 20 - horasAtras)).toISOString() })
const E = (n: number, fecha = HOY) => ({ lugar_id: "l" + n, fecha })
const cincuenta = Array.from({ length: 50 }, (_, i) => L(i + 1))
const ids = (r: { id: string }[]) => r.map((l) => l.id)

describe("lugaresConEvento", () => {
  it("50 lugares: solo los que tienen evento abierto", () => {
    expect(ids(lugaresConEvento(cincuenta, [E(7), E(12)], [], HOY))).toEqual(["l7", "l12"])
  })
  it("vendiendo ahora primero, después el evento más cercano a hoy", () => {
    const r = lugaresConEvento(cincuenta, [E(1, "2025-06-01"), E(2, "2026-01-11"), E(3), E(4), E(5)], [T(4, 5), T(5, 1)], HOY)
    expect(ids(r)).toEqual(["l5", "l4", "l3", "l2", "l1"])
  })
  it("sin eventos abiertos no hay ninguno, aunque haya pocos lugares", () => {
    expect(lugaresConEvento([L(1), L(2)], [], [], HOY)).toEqual([])
  })
  it("un lugar inactivo solo sale si todavía tiene un turno abierto", () => {
    expect(ids(lugaresConEvento([L(1, false), L(2, false)], [E(1), E(2)], [T(2, 1)], HOY))).toEqual(["l2"])
  })
})

describe("lugaresALaVista", () => {
  it("nunca más de los que caben", () => {
    expect(lugaresALaVista(cincuenta, null)).toHaveLength(3)
  })
  it("elegir uno que ya está no mueve los botones", () => {
    expect(ids(lugaresALaVista(cincuenta, L(3)))).toEqual(["l1", "l2", "l3"])
  })
  it("el elegido siempre se ve, aunque no tenga evento abierto", () => {
    expect(ids(lugaresALaVista(cincuenta, L(40)))).toEqual(["l1", "l2", "l40"])
    expect(ids(lugaresALaVista([], L(9)))).toEqual(["l9"])
  })
})
