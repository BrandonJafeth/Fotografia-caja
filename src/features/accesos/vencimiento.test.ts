import { describe, expect, it } from "vitest"
import { aInputLocal, cuantoFalta, limitar, MAX_HORAS, sumarHoras } from "./vencimiento"

const AHORA = new Date(2026, 11, 16, 20, 0)
const en = (h: number) => new Date(AHORA.getTime() + h * 3_600_000).toISOString()

describe("vencimiento de accesos", () => {
  it("de 4 h a 6 h: suma sobre el vencimiento actual", () => {
    expect(sumarHoras(en(4), 2, AHORA).toISOString()).toBe(en(6))
  })

  it("si ya venció, cuenta desde ahora", () => {
    expect(sumarHoras(en(-3), 2, AHORA).toISOString()).toBe(en(2))
  })

  it("sin vencimiento (null) cuenta desde ahora", () => {
    expect(sumarHoras(null, 1, AHORA).toISOString()).toBe(en(1))
  })

  it("nunca más de 7 días ni en el pasado", () => {
    expect(sumarHoras(en(MAX_HORAS - 1), 8, AHORA).toISOString()).toBe(en(MAX_HORAS))
    expect(limitar(new Date(en(-5)), AHORA).getTime()).toBe(AHORA.getTime() + 5 * 60_000)
  })

  it("texto de cuánto falta", () => {
    expect(cuantoFalta(en(3 + 1 / 3), AHORA)).toBe("en 3 h 20 min")
    expect(cuantoFalta(en(-0.5), AHORA)).toBe("venció hace 30 min")
    expect(cuantoFalta(en(72), AHORA)).toBe("en 3 días")
  })

  it("formato para el campo de fecha y hora", () => {
    expect(aInputLocal(AHORA)).toBe("2026-12-16T20:00")
  })
})
