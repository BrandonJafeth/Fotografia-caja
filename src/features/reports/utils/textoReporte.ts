import type { FilaReporte } from "@/shared/types/database.types"
import { fmtCRCTexto } from "@/shared/lib/formato"
import { fechaCorta } from "./periodo"
import { agruparPorLugar } from "./porLugar"

/** WhatsApp abre con el texto en la dirección: muy largo no abre (y nadie lo lee). El detalle completo va en el PDF. */
const MAX_LINEAS = 10

export interface Resumen {
  eventos: number
  fotos: number
  ventas: number
  efectivo: number
  sinpe: number
  papelSucio: number
  costoPapel: number
  gastos: number
  ganancia: number
}

export function resumir(filas: FilaReporte[]): Resumen {
  return filas.reduce<Resumen>(
    (r, f) => ({
      eventos: r.eventos + 1,
      fotos: r.fotos + f.fotos,
      ventas: r.ventas + f.ventas_total,
      efectivo: r.efectivo + f.efectivo,
      sinpe: r.sinpe + f.sinpe,
      papelSucio: r.papelSucio + f.papel_sucio,
      costoPapel: r.costoPapel + f.costo_papel,
      gastos: r.gastos + f.gastos,
      ganancia: r.ganancia + f.ganancia,
    }),
    { eventos: 0, fotos: 0, ventas: 0, efectivo: 0, sinpe: 0, papelSucio: 0, costoPapel: 0, gastos: 0, ganancia: 0 },
  )
}

export const cuantos = (n: number, uno: string, varios: string) => `${n.toLocaleString("de-DE")} ${n === 1 ? uno : varios}`
/** Lo que se resta: "−₡5.000", y "₡0" sin signo. */
export const menos = (n: number) => (Math.round(n) > 0 ? `−${fmtCRCTexto(n)}` : fmtCRCTexto(n))
/** Con pérdida se dice "pérdida"; un signo menos solo se pasa por alto. */
export const comoQuedo = (ganancia: number) =>
  ganancia < 0 ? { palabra: "Pérdida", monto: fmtCRCTexto(-ganancia) } : { palabra: "Ganancia", monto: fmtCRCTexto(ganancia) }

/** Mensaje para WhatsApp (negritas con *): primero lo que quedó, después la cuenta y de último el detalle. */
export function textoReporte(lugar: string, periodo: string, filas: FilaReporte[]): string {
  const r = resumir(filas)
  const total = comoQuedo(r.ganancia)
  const lineas = [
    "*REPORTE DE VENTAS*",
    lugar,
    periodo,
    "",
    `*${total.palabra.toUpperCase()}: ${total.monto}*`,
    "",
    "*La cuenta*",
    `Vendido: ${fmtCRCTexto(r.ventas)} (${cuantos(r.fotos, "foto", "fotos")})`,
    `Papel: ${menos(r.costoPapel)}${r.papelSucio ? ` (${cuantos(r.papelSucio, "hoja salió mal", "hojas salieron mal")})` : ""}`,
    `Gastos: ${menos(r.gastos)}`,
    "",
    "*Cómo pagaron*",
    `Efectivo: ${fmtCRCTexto(r.efectivo)}`,
    `SINPE: ${fmtCRCTexto(r.sinpe)}`,
  ]
  const detalle = (n: number, titulo: string, sub: string, ventas: number, gastado: number, ganancia: number) => {
    const q = comoQuedo(ganancia)
    lineas.push("", `*${n}. ${titulo}*`, sub, `Vendido ${fmtCRCTexto(ventas)} · Se gastó ${fmtCRCTexto(gastado)}`, `${q.palabra} ${q.monto}`)
  }
  const porLugar = agruparPorLugar(filas)
  if (filas.length > MAX_LINEAS && porLugar.length > 1) {
    lineas.push("", "*LUGAR POR LUGAR*")
    porLugar.slice(0, MAX_LINEAS).forEach((l, i) => detalle(i + 1, l.lugar, cuantos(l.eventos, "evento", "eventos"), l.ventas, l.gastado, l.ganancia))
    if (porLugar.length > MAX_LINEAS) lineas.push("", `…y ${cuantos(porLugar.length - MAX_LINEAS, "lugar", "lugares")} más (ya sumados arriba)`)
  } else if (filas.length > 1) {
    lineas.push("", "*EVENTO POR EVENTO*")
    filas.slice(0, MAX_LINEAS).forEach((f, i) =>
      detalle(i + 1, f.evento, porLugar.length > 1 ? `${fechaCorta(f.fecha)} · ${f.lugar}` : fechaCorta(f.fecha), f.ventas_total, f.costo_papel + f.gastos, f.ganancia),
    )
    if (filas.length > MAX_LINEAS) lineas.push("", `…y ${cuantos(filas.length - MAX_LINEAS, "evento", "eventos")} más (ya sumados arriba)`)
  } else if (filas.length === 1) {
    lineas.splice(1, 0, `*${filas[0].evento}*`)
  }
  return lineas.join("\n")
}

export function urlWhatsApp(texto: string) {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}
