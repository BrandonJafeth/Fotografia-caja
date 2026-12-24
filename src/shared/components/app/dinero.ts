import { fmtCRC } from "@/shared/lib/formato"
import { textoGanancia, textoPerdida } from "./estilos"

/** Lo que se resta siempre lleva el menos: "−₡5 000" (y "₡0" sin signo). */
export const fmtMenos = (n: number) => (Math.round(n) > 0 ? `−${fmtCRC(n)}` : fmtCRC(0))

/** Con pérdida cambia la palabra, no solo el color ni el signo. */
export const resultado = (ganancia: number) =>
  ganancia < 0
    ? { palabra: "Pérdida", monto: fmtCRC(-ganancia), color: textoPerdida }
    : { palabra: "Ganancia", monto: fmtCRC(ganancia), color: textoGanancia }
