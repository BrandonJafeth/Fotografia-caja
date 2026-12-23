import { describe, expect, it } from "vitest"
import { aNumero, DESPERDICIO_INICIAL, desperdicioReal, estimar, estimarSinPersonas, sugerir, type EventoPasado } from "./estimado"

const ev = (p: Partial<EventoPasado>): EventoPasado => ({
  id: "e", lugar_id: "l1", lugar: "Liceo de Nicoya", nombre: "Graduación 11.°", tipo: null,
  personas: 100, fotos: 100, ventas: 50, papel_sucio: 4, papel_agotado: false, ...p,
})
const nuevo = { nombre: "Algo", lugar_id: "l1", lugar: "Liceo de Nicoya", tipo: "graduacion" }
const SIN = { bajo: 0, alto: 0 }

describe("estimar", () => {
  it("200 personas, compran 6 de cada 10, 2 fotos cada una", () => {
    const e = estimar({ personas: 200, exacto: true, compranDe10: 6, fotosPorComprador: 2 }, SIN, 350, 0.05)
    expect(e).toEqual({ fotos: 240, bajo: 240, alto: 240, extra: 12, papel: 252, costo: 88200 })
  })
  it("el papel sale del buen día, no del promedio", () => {
    const e = estimar({ personas: 100, exacto: true, compranDe10: 5, fotosPorComprador: 2 }, { bajo: 0.3, alto: 0.4 }, 100, 0)
    expect(e).toMatchObject({ fotos: 100, bajo: 70, alto: 140, papel: 140 })
  })
  it("un dato aproximado abre el margen", () => {
    const d = { personas: 100, compranDe10: 5, fotosPorComprador: 2 }
    expect(estimar({ ...d, exacto: false }, SIN, 100, 0)).toMatchObject({ bajo: 85, alto: 115 })
    expect(estimar({ ...d, exacto: false }, null, 100, 0)!.alto).toBeGreaterThan(estimar({ ...d, exacto: true }, null, 100, 0)!.alto)
  })
  it("sin decir cuántos compran cuenta a todos; redondea sin hojas de más por decimales", () => {
    expect(estimar({ personas: 10, exacto: true, compranDe10: null, fotosPorComprador: 1.1 }, SIN, 100, 0)).toMatchObject({ fotos: 11, papel: 11 })
  })
  it("sin personas o sin fotos no hay estimado", () => {
    expect(estimar({ personas: null, exacto: true, compranDe10: 5, fotosPorComprador: 2 }, null, 350, 0)).toBeNull()
    expect(estimar({ personas: 50, exacto: true, compranDe10: 5, fotosPorComprador: null }, null, 350, 0)).toBeNull()
  })
})

describe("sugerir", () => {
  it("aprende cuántos compran y cuánto se llevan", () => {
    expect(sugerir([ev({ personas: 200, ventas: 120, fotos: 240 })], nuevo)).toMatchObject({ compranDe10: 6, fotosPorComprador: 2, eventos: 1 })
  })
  it("sin historia, sin ventas o sin personas no inventa", () => {
    expect(sugerir([], nuevo)).toBeNull()
    expect(sugerir([ev({ fotos: 0, ventas: 0 }), ev({ personas: null })], nuevo)).toBeNull()
  })
  it("mismo tipo de otro lugar antes que otro tipo del mismo lugar", () => {
    const r = sugerir([ev({ tipo: "bautizo", fotos: 500 }), ev({ lugar_id: "l2", tipo: "graduacion", nombre: "x", fotos: 150 })], nuevo)
    expect(r).toMatchObject({ compranDe10: 5, fotosPorComprador: 3, base: "parecidos" })
  })
  it("a los viejos sin tipo se lo saca del nombre", () => {
    expect(sugerir([ev({ lugar_id: "l2", nombre: "GRADUACION noche" })], nuevo)?.base).toBe("parecidos")
  })
  it("con 3 del mismo lugar ya no mira otros lugares", () => {
    expect(sugerir([ev({}), ev({}), ev({}), ev({ lugar_id: "l2", fotos: 900 })], nuevo)).toMatchObject({ eventos: 3, fotosPorComprador: 2 })
  })
  it("si no hay del tipo, usa el lugar", () => {
    expect(sugerir([ev({ tipo: "boda" })], nuevo)?.base).toBe("lugar")
  })
  it("no aprende a llevar poco de un evento donde faltó papel", () => {
    expect(sugerir([ev({}), ev({ fotos: 40, papel_agotado: true })], nuevo)).toMatchObject({ eventos: 1, fotosPorComprador: 2, corto: false })
    expect(sugerir([ev({}), ev({ fotos: 300, papel_agotado: true })], nuevo)?.eventos).toBe(2)
    expect(sugerir([ev({ papel_agotado: true })], nuevo)?.corto).toBe(true)
  })
  it("el margen sale de cuánto varían los eventos; todos iguales = sin margen", () => {
    expect(sugerir([ev({}), ev({}), ev({})], nuevo)?.margen).toEqual({ bajo: 0, alto: 0 })
    const m = sugerir([ev({ fotos: 50 }), ev({}), ev({ fotos: 150 })], nuevo)!.margen
    expect(m.bajo).toBeCloseTo(0.3)
    expect(m.alto).toBeCloseTo(0.3)
  })
})

it("sin saber cuántos vienen: lo vendido en eventos como ese, aunque no tengan personas", () => {
  const p = [50, 100, 150].map((fotos) => ev({ fotos, personas: null }))
  expect(estimarSinPersonas(p, nuevo, 100, 0)).toMatchObject({ fotos: 100, bajo: 70, alto: 130, papel: 130, eventos: 3 })
  expect(estimarSinPersonas([], nuevo, 100, 0)).toBeNull()
})

it("desperdicio: el real cuando ya hay suficientes fotos", () => {
  expect(desperdicioReal([ev({ fotos: 50, papel_sucio: 25 })])).toBe(DESPERDICIO_INICIAL)
  expect(desperdicioReal([ev({ fotos: 200, papel_sucio: 20 })])).toBe(0.1)
})

it("aNumero acepta coma o punto", () => {
  expect(aNumero("2,5")).toBe(2.5)
  expect([aNumero(""), aNumero("0"), aNumero(",")]).toEqual([null, null, null])
})
