import { jsPDF } from "jspdf"
import { describe, expect, it } from "vitest"
import type { FilaReporte } from "@/shared/types/database.types"
import letra400 from "../fuentes/reporte-400.ttf?inline"
import letra700 from "../fuentes/reporte-700.ttf?inline"
import { dibujarReporte, limpiar, nombreArchivo } from "./pdfReporte"

const base64 = (dataUrl: string) => dataUrl.split(",")[1]
const rec = { normal: base64(letra400), negrita: base64(letra700), logo: null }
const fila = (i: number): FilaReporte => ({
  evento_id: `e${i}`, evento: `Evento ${i}`, fecha: "2026-12-15", lugar_id: `l${i % 50}`, lugar: `Lugar ${i % 50}`,
  fotos: 10, ventas_total: 28000, efectivo: 18000, sinpe: 10000, papel_sucio: 2, costo_papel: 1200, gastos: 5000, ganancia: 21800,
})
const hojas = (n: number) =>
  dibujarReporte(jsPDF, rec, { lugar: "Nicoya", periodo: "Hoy", filas: Array.from({ length: n }, (_, i) => fila(i)) }).getNumberOfPages()

describe("PDF del reporte", () => {
  it("un evento cabe en una hoja y con muchos sigue en otras", () => {
    expect(hojas(1)).toBe(1)
    expect(hojas(200)).toBeGreaterThan(10)
  })
  it("quita lo que la letra no puede escribir", () => {
    expect(limpiar("Graduación 🎓 11.° ₡")).toBe("Graduación 11.° ₡")
    expect(nombreArchivo("Salón A/B: “Sur”", "2026-12-01", "2026-12-23")).toBe("Reporte Salón AB “Sur” 2026-12-01 al 2026-12-23.pdf")
  })
})
