import { describe, expect, it } from "vitest"
import { correoDesdeUsuario } from "./credenciales"

describe("correoDesdeUsuario", () => {
  it("arma el correo interno con el dominio", () => {
    expect(correoDesdeUsuario(" Maria123 ", "acceso.ejemplo.com")).toBe("maria123@acceso.ejemplo.com")
  })
  it("si trae @ lo usa tal cual (super admin)", () => {
    expect(correoDesdeUsuario("Admin@Correo.com", "acceso.ejemplo.com")).toBe("admin@correo.com")
  })
})
