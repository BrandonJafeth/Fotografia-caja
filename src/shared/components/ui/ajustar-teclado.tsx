import { useEffect } from "react"

/**
 * El teclado del teléfono tapa media pantalla pero no cambia el alto que ve el CSS, y los
 * diálogos quedaban por detrás. Mientras hay uno abierto se anota el alto que de verdad se ve.
 */
export function AjustarAlTeclado() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const raiz = document.documentElement.style
    const medir = () => {
      // con zoom de pellizco el alto también baja: ahí no se toca nada
      if (vv.scale > 1.01) return
      raiz.setProperty("--alto-visible", `${vv.height}px`)
      raiz.setProperty("--tapado-abajo", `${Math.max(0, window.innerHeight - vv.offsetTop - vv.height)}px`)
      raiz.setProperty("--centro-visible", `${vv.offsetTop + vv.height / 2}px`)
    }
    medir()
    vv.addEventListener("resize", medir)
    vv.addEventListener("scroll", medir)
    return () => {
      vv.removeEventListener("resize", medir)
      vv.removeEventListener("scroll", medir)
      raiz.removeProperty("--alto-visible")
      raiz.removeProperty("--centro-visible")
      raiz.removeProperty("--tapado-abajo")
    }
  }, [])
  return null
}
