/** Desde cuántas opciones conviene ofrecer un buscador. */
export const MUCHAS = 8

/** Para comparar sin importar tildes ni mayúsculas. */
export const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

/** ¿Están todas las palabras buscadas en alguno de los textos? Búsqueda vacía = todo coincide. */
export function coincide(busqueda: string, ...textos: (string | null | undefined | false)[]) {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return true
  const todo = normalizar(textos.filter(Boolean).join(" "))
  return palabras.every((p) => todo.includes(p))
}
