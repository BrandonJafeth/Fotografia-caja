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
  | "panel"
  | "encargados"
  | "vista-roles"
  | "ayuda"

/** dia = trabajo del evento; admin = manejo del lugar; dueno = solo super admin */
export type Grupo = "dia" | "admin" | "dueno"

interface DefSeccion {
  path: string
  titulo: string
  roles: readonly Rol[]
  grupo: Grupo
}

const ADMIN = ["encargado", "super_admin"] as const

const SUPER = ["super_admin"] as const

export const SECCIONES: Record<Seccion, DefSeccion> = {
  panel: { path: "/app/panel", titulo: "Panel global", roles: SUPER, grupo: "dueno" },
  inicio: { path: "/app/inicio", titulo: "Inicio", roles: ADMIN, grupo: "dia" },
  vender: { path: "/app/vender", titulo: "Vender", roles: ["cajero", "encargado", "super_admin"], grupo: "dia" },
  "mis-ventas": { path: "/app/mis-ventas", titulo: "Mis ventas", roles: ["cajero"], grupo: "dia" },
  corte: { path: "/app/corte", titulo: "Corte de papel", roles: ["impresor", "encargado", "super_admin"], grupo: "dia" },
  ventas: { path: "/app/ventas", titulo: "Ventas", roles: ADMIN, grupo: "admin" },
  eventos: { path: "/app/eventos", titulo: "Eventos y turnos", roles: ADMIN, grupo: "admin" },
  gastos: { path: "/app/gastos", titulo: "Gastos", roles: ADMIN, grupo: "admin" },
  reportes: { path: "/app/reportes", titulo: "Reportes", roles: ADMIN, grupo: "admin" },
  accesos: { path: "/app/accesos", titulo: "Accesos", roles: ADMIN, grupo: "admin" },
  encargados: { path: "/app/encargados", titulo: "Encargados", roles: SUPER, grupo: "dueno" },
  lugares: { path: "/app/lugares", titulo: "Lugares y precios", roles: SUPER, grupo: "dueno" },
  "vista-roles": { path: "/app/vista-roles", titulo: "Ver como cada rol", roles: SUPER, grupo: "dueno" },
  ayuda: { path: "/app/ayuda", titulo: "Cómo entrar", roles: SUPER, grupo: "dueno" },
}

/** Orden del menú lateral */
export const ORDEN_MENU: Seccion[] = [
  "panel",
  "inicio",
  "vender",
  "mis-ventas",
  "corte",
  "ventas",
  "eventos",
  "gastos",
  "reportes",
  "accesos",
  "encargados",
  "lugares",
  "vista-roles",
  "ayuda",
]

const PANTALLA_PRINCIPAL: Record<Rol, Seccion> = {
  cajero: "vender",
  impresor: "corte",
  encargado: "inicio",
  super_admin: "panel",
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

/** Roles que el super admin puede previsualizar con "Ver como cada rol". */
export const ROLES_VISTA = ["cajero", "impresor", "encargado"] as const
export type RolVista = (typeof ROLES_VISTA)[number]

/** Rol con el que se arma el menú y el guard: solo el super admin puede ver como otro rol. */
export function rolEfectivo(rol: Rol, vistaComo: RolVista | null | undefined): Rol {
  return rol === "super_admin" && vistaComo ? vistaComo : rol
}

export type Acceso = { tipo: "ok" } | { tipo: "login"; mensaje?: string } | { tipo: "redirigir"; a: string }

/** Lo que hace el guard de rutas para un perfil y una sección. */
export function resolverAcceso(
  perfil: Pick<Perfil, "rol" | "activo" | "expira_en"> | null | undefined,
  seccion: Seccion,
  ahora: Date = new Date(),
  vistaComo: RolVista | null = null,
): Acceso {
  if (!perfil) return { tipo: "login" }
  if (!perfilVigente(perfil, ahora)) return { tipo: "login", mensaje: MENSAJE_VENCIDO }
  const rol = rolEfectivo(perfil.rol, vistaComo)
  if (!puedeEntrar(rol, seccion)) return { tipo: "redirigir", a: rutaInicial(rol) }
  return { tipo: "ok" }
}
