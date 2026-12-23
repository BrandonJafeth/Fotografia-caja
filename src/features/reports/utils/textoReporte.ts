import type { FilaReporte } from "@/shared/types/database.types"
import { fmtCRCTexto } from "@/shared/lib/formato"
import { agruparPorLugar } from "./porLugar"

/** WhatsApp abre con el texto en la dirección: muy largo no abre (y nadie lo lee). */
const MAX_LINEAS = 20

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

/** Texto plano para WhatsApp (negritas con *). */
export function textoReporte(titulo: string, periodo: string, filas: FilaReporte[]): string {
  const r = resumir(filas)
  const lineas = [
    `*${titulo}*`,
    periodo,
    "",
    `Fotos: ${r.fotos}`,
    `Ventas: ${fmtCRCTexto(r.ventas)}`,
    `  Efectivo: ${fmtCRCTexto(r.efectivo)}`,
    `  SINPE: ${fmtCRCTexto(r.sinpe)}`,
    `Papel sucio: ${r.papelSucio} hojas`,
    `Costo de papel: ${fmtCRCTexto(r.costoPapel)}`,
    `Gastos: ${fmtCRCTexto(r.gastos)}`,
    `*Ganancia: ${fmtCRCTexto(r.ganancia)}*`,
  ]
  const porLugar = agruparPorLugar(filas)
  if (filas.length > MAX_LINEAS && porLugar.length > 1) {
    lineas.push("", "*Por lugar*")
    for (const l of porLugar.slice(0, MAX_LINEAS)) {
      lineas.push(`• ${l.lugar} (${l.eventos} ${l.eventos === 1 ? "evento" : "eventos"}): ${fmtCRCTexto(l.ventas)} → ganancia ${fmtCRCTexto(l.ganancia)}`)
    }
    if (porLugar.length > MAX_LINEAS) lineas.push(`…y ${porLugar.length - MAX_LINEAS} lugares más (ya sumados arriba)`)
  } else if (filas.length > 1) {
    lineas.push("", "*Por evento*")
    for (const f of filas.slice(0, MAX_LINEAS)) {
      lineas.push(`• ${f.evento} (${f.fecha}, ${f.lugar}): ${f.fotos} fotos, ${fmtCRCTexto(f.ventas_total)} → ganancia ${fmtCRCTexto(f.ganancia)}`)
    }
    if (filas.length > MAX_LINEAS) lineas.push(`…y ${filas.length - MAX_LINEAS} eventos más (ya sumados arriba)`)
  }
  return lineas.join("\n")
}

export function urlWhatsApp(texto: string) {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}
