import { fmtCRC } from "@/shared/lib/formato"

export type Tipo = "Impresor" | "Cajero" | "Ayudantes" | "Transporte" | "Comida" | "Otro"
export const TIPOS: Tipo[] = ["Ayudantes", "Impresor", "Cajero", "Transporte", "Comida", "Otro"]
/** Pagos a personas: se pone cuántos son y cuánto a cada uno */
export const PERSONAL: Partial<Record<Tipo, [string, string]>> = {
  Ayudantes: ["Ayudante", "Ayudantes"],
  Impresor: ["Impresor", "Impresores"],
  Cajero: ["Cajero", "Cajeros"],
}

/** Texto que queda guardado, ej. "Ayudantes · 3 × ₡10 000 · Juan, Ana, Luis" */
export function conceptoPersonal(tipo: Tipo, personas: number, porPersona: number, nota: string) {
  const [uno, varios] = PERSONAL[tipo]!
  const base = personas > 1 ? `${varios} · ${personas} × ${fmtCRC(porPersona)}` : uno
  return nota.trim() ? `${base} · ${nota.trim()}` : base
}
