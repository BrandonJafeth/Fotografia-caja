import { useEffect } from "react"
import { supabase } from "@/shared/lib/supabase"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import { esVentaRechazada } from "@/shared/offline/rechazadas"
import { sincronizarAhora } from "@/shared/offline/sync"
import { useSesionStore } from "@/features/auth/store/useSesionStore"

const CADA_MS = 30_000

/**
 * Sube la cola: al abrir la app, al volver la señal, al volver a primer plano,
 * cada 30 s si hay pendientes o ventas rechazadas por resolver (y con el botón manual de cada pantalla).
 */
export function SyncManager() {
  const { isOnline } = useNetwork()
  const usuarioId = useSesionStore((s) => s.perfil?.id ?? null)
  const hayPendientes = useOutboxStore((s) => s.pendientes.length > 0 || s.errores.some(esVentaRechazada))

  // Al abrir y cada vez que vuelve la señal
  useEffect(() => {
    if (!usuarioId || !isOnline) return
    // Renueva el token que no se pudo refrescar sin señal
    supabase.auth.startAutoRefresh().catch(() => undefined)
    void sincronizarAhora()
  }, [isOnline, usuarioId])

  // Al volver a primer plano
  useEffect(() => {
    if (!usuarioId) return
    const alVolver = () => {
      if (document.visibilityState === "visible") void sincronizarAhora()
    }
    document.addEventListener("visibilitychange", alVolver)
    window.addEventListener("online", alVolver)
    return () => {
      document.removeEventListener("visibilitychange", alVolver)
      window.removeEventListener("online", alVolver)
    }
  }, [usuarioId])

  // Cada 30 s mientras haya pendientes
  useEffect(() => {
    if (!usuarioId || !hayPendientes) return
    const t = window.setInterval(() => void sincronizarAhora(), CADA_MS)
    return () => window.clearInterval(t)
  }, [usuarioId, hayPendientes])

  return null
}
