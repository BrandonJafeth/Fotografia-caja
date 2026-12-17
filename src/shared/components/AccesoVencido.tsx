import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { CloudOff, CloudUpload, Loader2, LogOut } from "lucide-react"
import { sileo } from "sileo"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { cerrarSesion } from "@/features/auth/services/auth.service"
import { MENSAJE_VENCIDO } from "@/app/router/permisos"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import { sincronizarAhora } from "@/shared/offline/sync"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { panelClass } from "@/shared/components/app/estilos"
import { cn } from "@/shared/utils"

/**
 * El acceso venció (o lo desactivaron) con ventas suyas sin subir.
 * No deja vender más; espera señal para subirlas y recién ahí cierra sesión.
 */
export function AccesoVencido() {
  const navigate = useNavigate()
  const perfil = useSesionStore((s) => s.perfil)
  const propias = useOutboxStore((s) => s.pendientes.filter((o) => o.usuario_id === perfil?.id).length)
  const cargado = useOutboxStore((s) => s.cargado)
  const sincronizando = useOutboxStore((s) => s.sincronizando)
  const { isOnline } = useNetwork()
  const [confirmarSalir, setConfirmarSalir] = useState(false)

  // Con señal, intentar subir apenas se pueda
  useEffect(() => {
    if (isOnline) void sincronizarAhora()
  }, [isOnline])

  // Ya no queda nada suyo: ahora sí se cierra la sesión
  useEffect(() => {
    if (!cargado || propias > 0) return
    void cerrarSesion(MENSAJE_VENCIDO).then(() => navigate("/login", { replace: true }))
  }, [cargado, propias, navigate])

  const subir = async () => {
    const r = await sincronizarAhora()
    if (!r) sileo.warning({ title: "Sin señal", description: "Buscá wifi o datos y probá otra vez." })
  }

  const vence = perfil?.expira_en
    ? new Date(perfil.expira_en).toLocaleString("es-CR", { weekday: "short", hour: "numeric", minute: "2-digit" })
    : null

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-6">
      <div>
        <h1 className="titular text-[1.75rem] text-foreground">Tu acceso se cerró</h1>
        <p className="text-sm text-muted-foreground">
          {vence && (
            <>
              Venció {vence}
              <br />
            </>
          )}
          Ya no se pueden registrar ventas con este usuario.
        </p>
      </div>

      <div className={cn(panelClass, "p-5")}>
        <p className="cifra text-4xl font-bold text-aviso">{propias}</p>
        <p className="font-semibold text-foreground">{propias === 1 ? "venta sin subir" : "ventas sin subir"}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Están guardadas en este teléfono. Se suben solas cuando haya señal y después se cierra la sesión.
        </p>
        <button
          type="button"
          onClick={subir}
          disabled={sincronizando}
          className="btn-primario mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold"
        >
          {sincronizando ? <Loader2 className="size-4 animate-spin" /> : isOnline ? <CloudUpload className="size-4" /> : <CloudOff className="size-4" />}
          {sincronizando ? "Subiendo…" : isOnline ? "Subir ahora" : "Sin señal · probar de nuevo"}
        </button>
      </div>

      <div className="text-sm text-muted-foreground">
        <p>¿No hay forma de conseguir señal?</p>
        <p>Cerrá sesión y que el encargado entre en este teléfono: le van a salir estas ventas para subirlas a su nombre.</p>
        <button
          type="button"
          onClick={() => setConfirmarSalir(true)}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold text-destructive hover:bg-destructive/10"
        >
          <LogOut className="size-4" /> Cerrar sesión igual
        </button>
      </div>

      <ConfirmModal
        open={confirmarSalir}
        onOpenChange={setConfirmarSalir}
        onConfirm={async () => {
          setConfirmarSalir(false)
          await cerrarSesion(MENSAJE_VENCIDO)
          navigate("/login", { replace: true })
        }}
        title="¿Cerrar sesión con ventas sin subir?"
        description="No se borran: quedan en este teléfono. El encargado las puede subir entrando aquí con su usuario (le salen como “con error” → Reintentar)."
        confirmText="Cerrar sesión"
        variant="destructive"
      />
    </div>
  )
}
