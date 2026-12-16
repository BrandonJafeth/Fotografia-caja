import { describe, expect, it } from "vitest"
import { calcularPrecio, type PaquetePrecio, type ReglasPrecio } from "./calcularPrecio"

// Paquetes que crea el trigger lugar_paquetes_iniciales
const paquetesIniciales: PaquetePrecio[] = [
  { cantidad: 1, precio: 3000, activo: true },
  { cantidad: 2, precio: 6000, activo: true },
  { cantidad: 3, precio: 9000, activo: true },
  { cantidad: 4, precio: 10000, activo: true },
]

const porFoto: ReglasPrecio = { precio_foto: 3000, precio_extra: 2500, modo_extra: "por_foto" }
const repetir: ReglasPrecio = { precio_foto: 3000, precio_extra: 2500, modo_extra: "repetir_paquetes" }

describe("calcularPrecio (igual que precio_fotos en SQL)", () => {
  it("usa el paquete exacto", () => {
    expect(calcularPrecio(porFoto, paquetesIniciales, 1)).toBe(3000)
    expect(calcularPrecio(porFoto, paquetesIniciales, 3)).toBe(9000)
    expect(calcularPrecio(porFoto, paquetesIniciales, 4)).toBe(10000)
  })

  it("por_foto: paquete mayor + extra × precio_extra", () => {
    expect(calcularPrecio(porFoto, paquetesIniciales, 6)).toBe(15000)
  })

  it("repetir_paquetes: paquetes mayores completos + resto", () => {
    expect(calcularPrecio(repetir, paquetesIniciales, 6)).toBe(16000)
    expect(calcularPrecio(repetir, paquetesIniciales, 9)).toBe(23000)
    expect(calcularPrecio(repetir, paquetesIniciales, 8)).toBe(20000)
  })

  it("cantidad sin paquete menor al mayor → cantidad × precio_foto", () => {
    const soloUnoYCuatro = paquetesIniciales.filter((p) => p.cantidad === 1 || p.cantidad === 4)
    expect(calcularPrecio(porFoto, soloUnoYCuatro, 3)).toBe(9000)
    expect(calcularPrecio(repetir, soloUnoYCuatro, 2)).toBe(6000)
  })

  it("ignora paquetes inactivos", () => {
    const sinCuatro = paquetesIniciales.map((p) => (p.cantidad === 4 ? { ...p, activo: false } : p))
    // mayor activo = 3 → 9000 + 3 × 2500
    expect(calcularPrecio(porFoto, sinCuatro, 6)).toBe(16500)
  })

  it("sin paquetes cobra precio_foto c/u", () => {
    expect(calcularPrecio(porFoto, [], 5)).toBe(15000)
  })

  it("rechaza cantidades inválidas", () => {
    expect(() => calcularPrecio(porFoto, paquetesIniciales, 0)).toThrow()
    expect(() => calcularPrecio(porFoto, paquetesIniciales, -2)).toThrow()
  })
})
