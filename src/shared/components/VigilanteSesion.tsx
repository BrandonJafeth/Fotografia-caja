import { useEffect } from "react"
import { supabase } from "@/shared/lib/supabase"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { cerrarSesionSegura, revisarPerfil } from "@/features/auth/services/auth.service"
import { perfilVigente } from "@/app/router/permisos"
import { sincronizarAhora } from "@/shared/offline/sync"

async function sacar() {
  // Intenta subir lo pendiente antes de salir; la cola queda guardada igual.
  await Promise.race([sincronizarAhora(), new Promise((r) => setTimeout(r, 5000))]).catch(() => undefined)
  // Si quedan ventas suyas sin subir no sale: se muestra "Acceso vencido" hasta que suban
  await cerrarSesionSegura()
}

/** Saca al usuario si el acceso venció o fue desactivado (sin perder ventas sin subir). */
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
      const { perfil: p, accesoCerrado } = useSesionStore.getState()
      if (navigator.onLine) {
        // con señal manda el servidor (puede que le hayan alargado el acceso)
        void revisarPerfil().then((ok) => {
          if (!ok && !useSesionStore.getState().accesoCerrado) void sacar()
        })
        return
      }
      if (!accesoCerrado && p && !perfilVigente(p)) void sacar()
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
