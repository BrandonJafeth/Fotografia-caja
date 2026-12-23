import { describe, expect, it } from "vitest"
import { coincide } from "./buscar"

describe("coincide", () => {
  it("sin importar tildes, mayúsculas ni orden", () => {
    expect(coincide("tecnico NICOYA", "Colegio Técnico de Nicoya")).toBe(true)
    expect(coincide("nicoya colegio", "Colegio Técnico de Nicoya")).toBe(true)
  })
  it("todas las palabras tienen que estar, en cualquiera de los textos", () => {
    expect(coincide("graduacion hojancha", "Graduación 11.°", "Salón de Hojancha")).toBe(true)
    expect(coincide("graduacion samara", "Graduación 11.°", "Salón de Hojancha")).toBe(false)
  })
  it("vacío = todo", () => expect(coincide("  ", "x", null)).toBe(true))
})
