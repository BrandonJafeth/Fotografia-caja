import { useEffect, useState } from "react"
import { Capacitor } from "@capacitor/core"
import { Network } from "@capacitor/network"

/** Web/PWA: navigator.onLine + eventos. Nativo: @capacitor/network. */
export function useNetwork() {
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine))

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      let quitar: (() => void) | undefined
      let activo = true
      void Network.getStatus().then((s) => activo && setIsOnline(s.connected))
      void Network.addListener("networkStatusChange", (s) => setIsOnline(s.connected)).then((h) => {
        if (activo) quitar = () => void h.remove()
        else void h.remove()
      })
      return () => {
        activo = false
        quitar?.()
      }
    }

    const on = () => setIsOnline(true)
    const off = () => setIsOnline(false)
    window.addEventListener("online", on)
    window.addEventListener("offline", off)
    return () => {
      window.removeEventListener("online", on)
      window.removeEventListener("offline", off)
    }
  }, [])

  return { isOnline }
}
