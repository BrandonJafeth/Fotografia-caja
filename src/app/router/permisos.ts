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

interface DefSeccion {
  path: string
  titulo: string
  /** nombre para la barra de abajo del teléfono, si el normal no cabe */
  corto?: string
  roles: readonly Rol[]
  /**
   * Roles que la ven en el menú (por defecto, todos los que pueden entrar).
   * El super admin entra a todo, pero su menú se deja corto: lo demás se abre desde el Resumen.
   */
  enMenu?: readonly Rol[]
}

const ADMIN = ["encargado", "super_admin"] as const

const SUPER = ["super_admin"] as const

export const SECCIONES: Record<Seccion, DefSeccion> = {
  panel: { path: "/app/panel", titulo: "Resumen", roles: SUPER },
  inicio: { path: "/app/inicio", titulo: "Inicio", roles: ADMIN, enMenu: ["encargado"] },
  vender: { path: "/app/vender", titulo: "Vender", roles: ["cajero", "encargado", "super_admin"], enMenu: ["cajero", "encargado"] },
  "mis-ventas": { path: "/app/mis-ventas", titulo: "Mis ventas", roles: ["cajero"] },
  corte: { path: "/app/corte", titulo: "Corte de papel", corto: "Papel", roles: ["impresor", "encargado", "super_admin"], enMenu: ["impresor", "encargado"] },
  eventos: { path: "/app/eventos", titulo: "Eventos y turnos", roles: ADMIN },
  ventas: { path: "/app/ventas", titulo: "Ventas", roles: ADMIN },
  gastos: { path: "/app/gastos", titulo: "Gastos", roles: ADMIN },
  reportes: { path: "/app/reportes", titulo: "Reportes", roles: ADMIN },
  accesos: { path: "/app/accesos", titulo: "Accesos", roles: ADMIN },
  encargados: { path: "/app/encargados", titulo: "Encargados", roles: SUPER, enMenu: [] },
  lugares: { path: "/app/lugares", titulo: "Lugares y precios", roles: SUPER },
  "vista-roles": { path: "/app/vista-roles", titulo: "Ver como cada rol", roles: SUPER, enMenu: [] },
  ayuda: { path: "/app/ayuda", titulo: "Ayuda", roles: SUPER },
}

/** Orden del menú lateral */
export const ORDEN_MENU: Seccion[] = [
  "panel",
  "inicio",
  "vender",
  "mis-ventas",
  "corte",
  "eventos",
  "ventas",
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

/** Todas las secciones a las que el rol puede entrar. */
export function seccionesDe(rol: Rol | null | undefined): Seccion[] {
  return ORDEN_MENU.filter((s) => puedeEntrar(rol, s))
}

/** Lo que el super admin suma al menú cuando está atendiendo un lugar. */
const AL_ATENDER: readonly Seccion[] = ["vender", "corte"]

/**
 * Secciones del menú. `atendiendoLugar`: el super admin eligió un lugar
 * (le toca atenderlo), así que Vender y Corte de papel aparecen a la mano.
 */
export function menuDe(rol: Rol | null | undefined, atendiendoLugar = false): Seccion[] {
  return seccionesDe(rol).filter(
    (s) =>
      (SECCIONES[s].enMenu ?? SECCIONES[s].roles).includes(rol!) ||
      (rol === "super_admin" && atendiendoLugar && AL_ATENDER.includes(s)),
  )
}

/** Las 4 pantallas de la barra de abajo en el teléfono. No cambian solas: se aprende dónde está cada una. */
const EN_BARRA: Partial<Record<Rol, readonly Seccion[]>> = {
  super_admin: ["panel", "ventas", "gastos", "reportes"],
  encargado: ["inicio", "vender", "corte", "gastos"],
}

export function barraDe(rol: Rol | null | undefined): readonly Seccion[] {
  return (rol && EN_BARRA[rol]) || []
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
