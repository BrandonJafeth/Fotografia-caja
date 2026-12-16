import type { Perfil } from "@/shared/types/database.types"

export const fmtVence = (iso: string) =>
  new Date(iso).toLocaleString("es-CR", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })

export function vencido(p: Pick<Perfil, "expira_en">) {
  return !!p.expira_en && new Date(p.expira_en).getTime() <= Date.now()
}
