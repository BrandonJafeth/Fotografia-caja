import { useState } from "react"

/**
 * Listas largas (cientos de ventas, accesos…): se muestran de a `paso` filas.
 * Los totales se calculan con la lista completa; esto solo limita lo que se dibuja.
 * `clave` (ej. el turno) vuelve a empezar al cambiar de lista.
 */
export function useDeAPoco<T>(lista: T[], clave: string | null | undefined, paso = 100) {
  const [estado, setEstado] = useState({ clave, cuantos: paso })
  const cuantos = estado.clave === clave ? estado.cuantos : paso
  if (estado.clave !== clave) setEstado({ clave, cuantos: paso })
  return {
    visibles: lista.length > cuantos ? lista.slice(0, cuantos) : lista,
    quedan: Math.max(0, lista.length - cuantos),
    verMas: () => setEstado({ clave, cuantos: cuantos + paso }),
  }
}
