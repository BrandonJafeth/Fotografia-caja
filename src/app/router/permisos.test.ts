import { describe, expect, it } from "vitest"
import type { Rol } from "@/shared/types/database.types"
import {
  barraDe,
  MENSAJE_VENCIDO,
  ORDEN_MENU,
  puedeEntrar,
  resolverAcceso,
  rolEfectivo,
  rutaInicial,
  SECCIONES,
  menuDe,
  seccionesDe,
  type Seccion,
} from "./permisos"

const esperado: Record<Rol, Seccion[]> = {
  cajero: ["vender", "mis-ventas"],
  impresor: ["corte"],
  encargado: ["inicio", "vender", "corte", "eventos", "ventas", "gastos", "reportes", "accesos"],
  super_admin: [
    "panel",
    "inicio",
    "vender",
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
  ],
}

const perfil = (rol: Rol, extra: { activo?: boolean; expira_en?: string | null } = {}) => ({
  rol,
  activo: extra.activo ?? true,
  expira_en: extra.expira_en ?? null,
})

describe("guard de rutas por rol", () => {
  for (const rol of Object.keys(esperado) as Rol[]) {
    it(`${rol} solo entra a lo suyo`, () => {
      expect(seccionesDe(rol)).toEqual(esperado[rol])
      for (const s of ORDEN_MENU) {
        const debe = esperado[rol].includes(s)
        expect(puedeEntrar(rol, s)).toBe(debe)
        const acceso = resolverAcceso(perfil(rol), s)
        expect(acceso.tipo).toBe(debe ? "ok" : "redirigir")
        if (acceso.tipo === "redirigir") {
          expect(acceso.a).toBe(rutaInicial(rol))
          // la ruta a la que lo manda sí le corresponde
          const destino = ORDEN_MENU.find((x) => SECCIONES[x].path === acceso.a)!
          expect(puedeEntrar(rol, destino)).toBe(true)
        }
      }
    })
  }

  it("el menú del super admin es corto; lo demás se abre desde el Resumen", () => {
    expect(menuDe("super_admin")).toEqual(["panel", "eventos", "ventas", "gastos", "reportes", "accesos", "lugares", "ayuda"])
    // atendiendo un lugar: vender y corte a la mano
    expect(menuDe("super_admin", true)).toEqual(["panel", "vender", "corte", "eventos", "ventas", "gastos", "reportes", "accesos", "lugares", "ayuda"])
    expect(menuDe("encargado", true)).toEqual(menuDe("encargado"))
    // aunque no estén en el menú, puede entrar
    for (const s of ["inicio", "vender", "corte", "encargados", "vista-roles"] as Seccion[]) {
      expect(menuDe("super_admin")).not.toContain(s)
      expect(resolverAcceso(perfil("super_admin"), s).tipo).toBe("ok")
    }
  })

  it("la barra de abajo solo trae pantallas de su menú, y el cajero no la tiene", () => {
    for (const rol of ["super_admin", "encargado"] as Rol[]) {
      expect(barraDe(rol)).toHaveLength(4)
      for (const s of barraDe(rol)) expect(menuDe(rol)).toContain(s)
      expect(SECCIONES[barraDe(rol)[0]].path).toBe(rutaInicial(rol))
    }
    expect(barraDe("cajero")).toEqual([])
    expect(barraDe("impresor")).toEqual([])
  })

  it("los demás roles ven en el menú todo lo que pueden abrir", () => {
    for (const rol of ["cajero", "impresor", "encargado"] as Rol[]) expect(menuDe(rol)).toEqual(seccionesDe(rol))
  })

  it("cada rol abre en su pantalla principal", () => {
    expect(rutaInicial("cajero")).toBe("/app/vender")
    expect(rutaInicial("impresor")).toBe("/app/corte")
    expect(rutaInicial("encargado")).toBe("/app/inicio")
    expect(rutaInicial("super_admin")).toBe("/app/panel")
  })

  it("el cajero no ve reportes, gastos ni lugares", () => {
    for (const s of ["reportes", "gastos", "lugares", "accesos", "corte"] as Seccion[]) {
      expect(puedeEntrar("cajero", s)).toBe(false)
    }
  })

  it("solo el super admin ve el panel global, encargados y la vista por rol", () => {
    for (const s of ["panel", "encargados", "vista-roles", "ayuda", "lugares"] as Seccion[]) {
      expect(puedeEntrar("super_admin", s)).toBe(true)
      expect(puedeEntrar("encargado", s)).toBe(false)
      expect(puedeEntrar("cajero", s)).toBe(false)
    }
  })

  it("ver como otro rol solo cambia al super admin", () => {
    expect(rolEfectivo("super_admin", "cajero")).toBe("cajero")
    expect(rolEfectivo("super_admin", null)).toBe("super_admin")
    expect(rolEfectivo("encargado", "cajero")).toBe("encargado")
    expect(rolEfectivo("cajero", "encargado")).toBe("cajero")
  })

  it("el super admin viendo como cajero queda con el menú del cajero", () => {
    const ahora = new Date()
    expect(resolverAcceso(perfil("super_admin"), "vender", ahora, "cajero")).toEqual({ tipo: "ok" })
    expect(resolverAcceso(perfil("super_admin"), "panel", ahora, "cajero")).toEqual({ tipo: "redirigir", a: "/app/vender" })
    expect(resolverAcceso(perfil("super_admin"), "corte", ahora, "impresor")).toEqual({ tipo: "ok" })
    // un encargado no puede usar la vista para entrar a lo del super admin
    expect(resolverAcceso(perfil("encargado"), "lugares", ahora, "cajero")).toEqual({ tipo: "redirigir", a: "/app/inicio" })
  })

  it("el impresor no puede vender", () => {
    expect(puedeEntrar("impresor", "vender")).toBe(false)
  })

  it("sin perfil manda al login", () => {
    expect(resolverAcceso(null, "vender")).toEqual({ tipo: "login" })
    expect(puedeEntrar(null, "vender")).toBe(false)
  })

  it("acceso vencido o inactivo manda al login con mensaje", () => {
    const ahora = new Date("2026-12-16T12:00:00Z")
    expect(resolverAcceso(perfil("cajero", { expira_en: "2026-12-16T11:59:00Z" }), "vender", ahora)).toEqual({
      tipo: "login",
      mensaje: MENSAJE_VENCIDO,
    })
    expect(resolverAcceso(perfil("cajero", { activo: false }), "vender", ahora)).toEqual({
      tipo: "login",
      mensaje: MENSAJE_VENCIDO,
    })
    expect(resolverAcceso(perfil("cajero", { expira_en: "2026-12-16T13:00:00Z" }), "vender", ahora)).toEqual({
      tipo: "ok",
    })
  })
})
