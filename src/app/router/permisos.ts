import type { Perfil, Rol } from "@/shared/types/database.types"

export type Seccion =
  | "inicio"
  | "vender"
  | "mis-ventas"
  | "ventas"
  | "corte"
  | "eventos"
  | "gastos"
  | "reportes"
  | "accesos"
  | "lugares"

interface DefSeccion {
  path: string
  titulo: string
  roles: readonly Rol[]
}

const ADMIN = ["encargado", "super_admin"] as const

export const SECCIONES: Record<Seccion, DefSeccion> = {
  inicio: { path: "/app/inicio", titulo: "Inicio", roles: ADMIN },
  vender: { path: "/app/vender", titulo: "Vender", roles: ["cajero", "encargado", "super_admin"] },
  "mis-ventas": { path: "/app/mis-ventas", titulo: "Mis ventas", roles: ["cajero"] },
  ventas: { path: "/app/ventas", titulo: "Ventas", roles: ADMIN },
  corte: { path: "/app/corte", titulo: "Corte de papel", roles: ["impresor", "encargado", "super_admin"] },
  eventos: { path: "/app/eventos", titulo: "Eventos y turnos", roles: ADMIN },
  gastos: { path: "/app/gastos", titulo: "Gastos", roles: ADMIN },
  reportes: { path: "/app/reportes", titulo: "Reportes", roles: ADMIN },
  accesos: { path: "/app/accesos", titulo: "Accesos", roles: ADMIN },
  lugares: { path: "/app/lugares", titulo: "Lugares y precios", roles: ["super_admin"] },
}

/** Orden del menú lateral */
export const ORDEN_MENU: Seccion[] = [
  "inicio",
  "vender",
  "mis-ventas",
  "corte",
  "ventas",
  "eventos",
  "gastos",
  "reportes",
  "accesos",
  "lugares",
]

const PANTALLA_PRINCIPAL: Record<Rol, Seccion> = {
  cajero: "vender",
  impresor: "corte",
  encargado: "inicio",
  super_admin: "inicio",
}

export const MENSAJE_VENCIDO = "Este acceso ya venció, pedile uno nuevo al encargado"

export function puedeEntrar(rol: Rol | null | undefined, seccion: Seccion): boolean {
  return !!rol && SECCIONES[seccion].roles.includes(rol)
}

export function rutaInicial(rol: Rol): string {
  return SECCIONES[PANTALLA_PRINCIPAL[rol]].path
}

export function seccionesDe(rol: Rol | null | undefined): Seccion[] {
  return ORDEN_MENU.filter((s) => puedeEntrar(rol, s))
}

export function perfilVigente(
  perfil: Pick<Perfil, "activo" | "expira_en"> | null | undefined,
  ahora: Date = new Date(),
): boolean {
  if (!perfil || !perfil.activo) return false
  return !perfil.expira_en || new Date(perfil.expira_en).getTime() > ahora.getTime()
}

export type Acceso = { tipo: "ok" } | { tipo: "login"; mensaje?: string } | { tipo: "redirigir"; a: string }

/** Lo que hace el guard de rutas para un perfil y una sección. */
export function resolverAcceso(
  perfil: Pick<Perfil, "rol" | "activo" | "expira_en"> | null | undefined,
  seccion: Seccion,
  ahora: Date = new Date(),
): Acceso {
  if (!perfil) return { tipo: "login" }
  if (!perfilVigente(perfil, ahora)) return { tipo: "login", mensaje: MENSAJE_VENCIDO }
  if (!puedeEntrar(perfil.rol, seccion)) return { tipo: "redirigir", a: rutaInicial(perfil.rol) }
  return { tipo: "ok" }
}
