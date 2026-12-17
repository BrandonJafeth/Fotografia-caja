/** Supabase (PostgREST) devuelve como máximo 1000 filas por consulta. */
export const FILAS_POR_PAGINA = 1000

type Pagina<T> = { data: T[] | null; error: unknown }

/**
 * Trae todas las filas pidiendo de a `porPagina` hasta que una página venga incompleta.
 * Sin esto, con más de 1000 ventas los totales saldrían cortos sin avisar.
 * `pedir(desde, hasta)` recibe el rango inclusivo (como `.range()` de supabase-js).
 */
export async function traerTodo<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<Pagina<T>>,
  porPagina = FILAS_POR_PAGINA,
): Promise<T[]> {
  const todas: T[] = []
  for (let desde = 0; ; desde += porPagina) {
    const { data, error } = await pedir(desde, desde + porPagina - 1)
    if (error) throw error
    const filas = data ?? []
    todas.push(...filas)
    if (filas.length < porPagina) return todas
  }
}
