import type { jsPDF } from "jspdf"
import type { FilaReporte } from "@/shared/types/database.types"
import { fmtCRCTexto } from "@/shared/lib/formato"
import letra400 from "../fuentes/reporte-400.ttf?url"
import letra700 from "../fuentes/reporte-700.ttf?url"
import { fechaCorta } from "./periodo"
import { agruparPorLugar } from "./porLugar"
import { comoQuedo, cuantos, menos, resumir } from "./textoReporte"

// Hoja carta en milímetros. El PDF siempre va en papel blanco: sus colores no siguen el tema de la app.
const ANCHO = 215.9
const ALTO = 279.4
const M = 18
const DER = ANCHO - M
const PIE = ALTO - 20
type Color = [number, number, number]
const TINTA: Color = [24, 24, 27]
const GRIS: Color = [92, 92, 99]
const RAYA: Color = [214, 214, 219]
const VERDE: Color = [21, 110, 60]
/** lo que se gastó, igual que en la app */
const NARANJA: Color = [146, 64, 14]
const ROJO: Color = [180, 35, 30]

export interface DatosPdf {
  lugar: string
  periodo: string
  filas: FilaReporte[]
  hecho?: Date
}
export interface Recursos {
  /** letras en base64 */
  normal: string
  negrita: string
  logo: Uint8Array | null
}
type Constructor = typeof jsPDF

/** La letra del PDF solo trae caracteres latinos: un emoji en el nombre saldría como basura. */
export const limpiar = (t: string) =>
  t
    .normalize("NFC")
    .replace(/[^\u0020-\u007e\u00a1-\u00ff–—‘’“”•…₡−]/gu, "")
    .replace(/\s+/g, " ")
    .trim()

export function nombreArchivo(lugar: string, desde: string, hasta: string) {
  const l = limpiar(lugar).replace(/[\\/:*?"<>|.]/g, "").trim() || "Lugar"
  return `Reporte ${l} ${desde === hasta ? desde : `${desde} al ${hasta}`}.pdf`
}

export function dibujarReporte(JsPDF: Constructor, rec: Recursos, { lugar, periodo, filas, hecho = new Date() }: DatosPdf): jsPDF {
  const doc = new JsPDF({ unit: "mm", format: "letter", compress: true })
  doc.addFileToVFS("n.ttf", rec.normal)
  doc.addFont("n.ttf", "Reporte", "normal")
  doc.addFileToVFS("b.ttf", rec.negrita)
  doc.addFont("b.ttf", "Reporte", "bold")
  doc.setProperties({ title: limpiar(`Reporte de ventas, ${lugar}, ${periodo}`), author: "Photographic Chaguí" })
  doc.setLanguage("es-CR")

  const estilo = (tam: number, negrita = false, color: Color = TINTA) => {
    doc.setFont("Reporte", negrita ? "bold" : "normal")
    doc.setFontSize(tam)
    doc.setTextColor(...color)
  }
  /** Recorta con "…" lo que no cabe en una línea. */
  const caber = (t: string, ancho: number) => {
    let s = limpiar(t)
    if (doc.getTextWidth(s) <= ancho) return s
    while (s && doc.getTextWidth(`${s}…`) > ancho) s = s.slice(0, -1)
    return `${s.trimEnd()}…`
  }
  const raya = (y: number, color: Color = RAYA, grueso = 0.25) => {
    doc.setDrawColor(...color)
    doc.setLineWidth(grueso)
    doc.line(M, y, DER, y)
  }

  const r = resumir(filas)
  const lugares = agruparPorLugar(filas)
  const total = comoQuedo(r.ganancia)
  const colorTotal = r.ganancia < 0 ? ROJO : VERDE

  // Encabezado
  if (rec.logo) doc.addImage(rec.logo, "PNG", M, 14, 13, 13)
  const xt = rec.logo ? M + 17 : M
  estilo(15, true)
  doc.text("Reporte de ventas", xt, 20)
  estilo(10, false, GRIS)
  doc.text("Photographic Chaguí", xt, 25.5)
  raya(32)

  estilo(18, true)
  let y = 43
  for (const linea of (doc.splitTextToSize(limpiar(lugar), DER - M) as string[]).slice(0, 2)) {
    doc.text(linea, M, y)
    y += 8
  }
  estilo(12, false, GRIS)
  doc.text(limpiar(periodo), M, y)
  y += 6
  doc.text(caber(filas.length === 1 ? filas[0].evento : cuantos(filas.length, "evento", "eventos"), DER - M), M, y)

  // Lo primero que se busca: cuánto quedó
  y += 15
  estilo(12, true)
  doc.text(total.palabra, M, y)
  y += 13
  estilo(36, true, colorTotal)
  doc.text(total.monto, M, y)

  // La cuenta, a todo el ancho
  y += 14
  const cuenta = (nombre: string, detalle: string, monto: string, color = TINTA) => {
    estilo(12)
    doc.text(nombre, M, y)
    estilo(10.5, false, GRIS)
    doc.text(detalle, M + 34, y)
    estilo(12, true, color)
    doc.text(monto, DER, y, { align: "right" })
    raya(y + 3.5)
    y += 9.5
  }
  cuenta("Vendido", cuantos(r.fotos, "foto", "fotos"), fmtCRCTexto(r.ventas))
  cuenta("Papel", r.papelSucio ? cuantos(r.papelSucio, "hoja salió mal", "hojas salieron mal") : "", menos(r.costoPapel), NARANJA)
  cuenta("Gastos", "ayudantes, transporte y otros", menos(r.gastos), NARANJA)
  estilo(12, true)
  doc.text(total.palabra, M, y)
  estilo(12, true, colorTotal)
  doc.text(total.monto, DER, y, { align: "right" })

  y += 13
  estilo(12, true)
  doc.text("Cómo pagaron", M, y)
  y += 8
  cuenta("Efectivo", "", fmtCRCTexto(r.efectivo))
  cuenta("SINPE", "", fmtCRCTexto(r.sinpe))

  // Tablas: la primera columna es el nombre; las demás, números a la derecha
  const X = { fotos: 112, vendido: 140, gastado: 169, queda: DER }
  const tabla = (titulo: string, filasT: { nombre: string; sub: string; fotos: number; ventas: number; gastado: number; ganancia: number }[]) => {
    const encabezado = (seguido: boolean) => {
      estilo(12, true)
      doc.text(seguido ? `${titulo} (sigue)` : titulo, M, y)
      y += 8
      estilo(9.5, false, GRIS)
      doc.text("Fotos", X.fotos, y, { align: "right" })
      doc.text("Vendido", X.vendido, y, { align: "right" })
      doc.text("Se gastó", X.gastado, y, { align: "right" })
      doc.text("Ganancia", X.queda, y, { align: "right" })
      raya(y + 2.5, TINTA, 0.4)
      y += 8.5
    }
    const nuevaHoja = () => {
      doc.addPage()
      y = 22
    }
    y += 6
    if (y + 34 > PIE) nuevaHoja()
    encabezado(false)
    for (const f of filasT) {
      if (y + 6 > PIE) {
        nuevaHoja()
        encabezado(true)
      }
      estilo(11, true)
      doc.text(caber(f.nombre, X.fotos - 11 - M), M, y)
      estilo(11)
      doc.text(f.fotos.toLocaleString("de-DE"), X.fotos, y, { align: "right" })
      doc.text(fmtCRCTexto(f.ventas), X.vendido, y, { align: "right" })
      estilo(11, false, NARANJA)
      doc.text(menos(f.gastado), X.gastado, y, { align: "right" })
      estilo(11, true, f.ganancia < 0 ? ROJO : VERDE)
      doc.text(f.ganancia < 0 ? `−${fmtCRCTexto(-f.ganancia)}` : fmtCRCTexto(f.ganancia), X.queda, y, { align: "right" })
      estilo(9.5, false, GRIS)
      doc.text(caber(f.sub, X.fotos - 11 - M), M, y + 4.6)
      raya(y + 7.6)
      y += 13
    }
  }
  if (lugares.length > 1) {
    tabla("Lugar por lugar", lugares.map((l) => ({ nombre: l.lugar, sub: cuantos(l.eventos, "evento", "eventos"), fotos: l.fotos, ventas: l.ventas, gastado: l.gastado, ganancia: l.ganancia })))
  }
  if (filas.length > 1) {
    tabla(
      "Evento por evento",
      filas.map((f) => ({
        nombre: f.evento,
        sub: lugares.length > 1 ? `${fechaCorta(f.fecha)} · ${f.lugar}` : fechaCorta(f.fecha),
        fotos: f.fotos,
        ventas: f.ventas_total,
        gastado: f.costo_papel + f.gastos,
        ganancia: f.ganancia,
      })),
    )
  }

  const hojas = doc.getNumberOfPages()
  const cuando = hecho.toLocaleString("es-CR", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })
  for (let i = 1; i <= hojas; i++) {
    doc.setPage(i)
    estilo(9, false, GRIS)
    doc.text(limpiar(`Hecho el ${cuando.replace(/\s/g, " ")}`), M, ALTO - 11)
    doc.text(`Hoja ${i} de ${hojas}`, DER, ALTO - 11, { align: "right" })
  }
  return doc
}

async function bajar(url: string): Promise<Uint8Array> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`No se pudo leer ${url}`)
  return new Uint8Array(await res.arrayBuffer())
}

function base64(b: Uint8Array) {
  let s = ""
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}

let listo: Promise<{ JsPDF: Constructor; rec: Recursos }> | null = null

/**
 * Trae lo que ocupa el PDF (guardado en el teléfono, sirve sin señal). Se llama al abrir Reportes:
 * el teléfono solo deja compartir justo después del toque, así que armarlo tiene que ser inmediato.
 */
export function prepararPdf() {
  listo ??= Promise.all([import("jspdf"), bajar(letra400), bajar(letra700), bajar("/marca/obturador.png").catch(() => null)])
    .then(([m, n, b, logo]) => ({ JsPDF: m.jsPDF, rec: { normal: base64(n), negrita: base64(b), logo } }))
    .catch((e) => {
      listo = null
      throw e
    })
  return listo
}

export async function archivoReporte(datos: DatosPdf, nombre: string): Promise<File> {
  const { JsPDF, rec } = await prepararPdf()
  return new File([dibujarReporte(JsPDF, rec, datos).output("blob")], nombre, { type: "application/pdf" })
}
