import { useEffect } from "react"
import { supabase } from "@/shared/lib/supabase"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { cerrarSesion, revisarPerfil } from "@/features/auth/services/auth.service"
import { MENSAJE_VENCIDO, perfilVigente } from "@/app/router/permisos"
import { sincronizarAhora } from "@/shared/offline/sync"

async function sacar() {
  // Intenta subir lo pendiente antes de salir; la cola queda guardada igual.
  await Promise.race([sincronizarAhora(), new Promise((r) => setTimeout(r, 5000))]).catch(() => undefined)
  await cerrarSesion(MENSAJE_VENCIDO)
}

/** Saca al usuario si el acceso venció o fue desactivado. */
export function VigilanteSesion() {
  const { isOnline } = useNetwork()
  const perfilId = useSesionStore((s) => s.perfil?.id ?? null)

  // Con señal: perfil fresco del servidor (activo / expira_en)
  useEffect(() => {
    if (!perfilId || !isOnline) return
    let vivo = true
    void revisarPerfil().then((ok) => {
      if (vivo && !ok) void sacar()
    })
    return () => {
      vivo = false
    }
  }, [perfilId, isOnline])

  // Cada minuto: expira_en guardado (sirve sin señal) y, con señal, el perfil del servidor
  // (así un cajero desactivado sale aunque tenga la app abierta)
  useEffect(() => {
    if (!perfilId) return
    const t = window.setInterval(() => {
      const p = useSesionStore.getState().perfil
      if (p && !perfilVigente(p)) {
        void sacar()
        return
      }
      if (navigator.onLine) {
        void revisarPerfil().then((ok) => {
          if (!ok) void sacar()
        })
      }
    }, 60_000)
    return () => window.clearInterval(t)
  }, [perfilId])

  // Si Supabase cierra la sesión (refresh token inválido), limpiar lo local
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT" && useSesionStore.getState().perfil) {
        useSesionStore.getState().limpiar(null)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return null
}
