/** Si trae @ se usa como correo (super admin). Si no, usuario@dominio interno. */
export function correoDesdeUsuario(texto: string, dominio: string): string {
  const limpio = texto.trim().toLowerCase()
  if (limpio.includes("@")) return limpio
  return `${limpio.replace(/\s+/g, "")}@${dominio}`
}

export function esCorreo(texto: string): boolean {
  return texto.includes("@")
}
