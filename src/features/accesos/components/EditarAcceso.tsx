import { useState } from "react"
import { KeyRound, Loader2, RotateCcw, Save, UserCheck } from "lucide-react"
import { sileo } from "sileo"
import { Etiqueta } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass } from "@/shared/components/app/estilos"
import { NOMBRE_ROL } from "@/shared/components/layout/menu"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet"
import { mensajeError } from "@/shared/lib/formato"
import type { Perfil } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useActualizarAcceso, useNuevoPin } from "../hooks/useAccesos"
import type { AccesoCreado } from "../services/accesos.service"
import { fmtVence } from "../utils"
import { aInputLocal, cuantoFalta, limitar, sumarHoras } from "../vencimiento"

const SUMAR = [1, 2, 4, 8]

/**
 * Ajustar un acceso sin crear otro usuario: darle más (o menos) tiempo,
 * corregir el nombre, volver a activarlo o darle un PIN nuevo si se perdió.
 */
export function EditarAcceso({
  perfil,
  onCerrar,
  onPinNuevo,
}: {
  perfil: Perfil | null
  onCerrar: () => void
  onPinNuevo: (acceso: AccesoCreado) => void
}) {
  return (
    <Sheet open={!!perfil} onOpenChange={(o) => !o && onCerrar()}>
      <SheetContent side="bottom" className="max-h-[calc(var(--alto-visible,100dvh)*0.92)] overflow-y-auto rounded-t-3xl border-border bg-popover pb-[calc(1rem+var(--safe-area-inset-bottom))]">
        {perfil && <Formulario key={perfil.id + perfil.expira_en + perfil.activo} perfil={perfil} onCerrar={onCerrar} onPinNuevo={onPinNuevo} />}
      </SheetContent>
    </Sheet>
  )
}

function Formulario({ perfil, onCerrar, onPinNuevo }: { perfil: Perfil; onCerrar: () => void; onPinNuevo: (a: AccesoCreado) => void }) {
  const actualizar = useActualizarAcceso()
  const pin = useNuevoPin()
  const temporal = perfil.rol !== "encargado"
  const [nombre, setNombre] = useState(perfil.nombre)
  const [vence, setVence] = useState<Date | null>(null) // null = sin cambio
  const [activar, setActivar] = useState(false)
  const [confirmarPin, setConfirmarPin] = useState(false)

  const ahora = new Date()
  const vencido = !!perfil.expira_en && new Date(perfil.expira_en) <= ahora
  const efectivo = vence ? vence.toISOString() : perfil.expira_en
  const cambioNombre = nombre.trim() !== perfil.nombre && nombre.trim().length > 0
  const hayCambios = cambioNombre || vence !== null || activar

  const guardar = async () => {
    try {
      await actualizar.mutateAsync({
        id: perfil.id,
        cambio: {
          ...(cambioNombre && { nombre: nombre.trim().slice(0, 60) }),
          ...(vence && { expira_en: vence.toISOString() }),
          ...(activar && { activo: true }),
        },
      })
      sileo.success({
        title: "Acceso actualizado",
        description: vence ? `Ahora vence ${fmtVence(vence.toISOString())}` : undefined,
        duration: 2200,
      })
      onCerrar()
    } catch (e) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(e) })
    }
  }

  const darPin = async () => {
    try {
      const a = await pin.mutateAsync(perfil.id)
      onPinNuevo({ ...a, nuevo_pin: true })
      onCerrar()
    } catch (e) {
      sileo.error({ title: "No se pudo cambiar el PIN", description: mensajeError(e) })
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 px-4">
      <SheetHeader className="px-0 pb-0">
        <SheetTitle className="titular text-xl">Ajustar acceso</SheetTitle>
        <SheetDescription>
          {perfil.nombre} · {NOMBRE_ROL[perfil.rol]} · <span className="font-semibold text-foreground">{perfil.usuario}</span>
        </SheetDescription>
      </SheetHeader>

      {!perfil.activo && (
        <div className="rounded-xl border border-aviso/40 bg-aviso/10 p-3 text-sm text-foreground">
          Este acceso está desactivado.
          <button
            type="button"
            onClick={() => setActivar((v) => !v)}
            aria-pressed={activar}
            className={cn("mt-2 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border px-3 font-semibold", activar ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground")}
          >
            <UserCheck className="size-4" /> {activar ? "Se va a activar al guardar" : "Volver a activar"}
          </button>
        </div>
      )}

      {temporal && (
        <section aria-labelledby="vence-titulo" className="grid gap-2.5">
          <h3 id="vence-titulo" className="font-semibold text-foreground">
            ¿Hasta cuándo puede entrar?
          </h3>
          <p className="text-sm text-muted-foreground">
            {perfil.expira_en ? (
              <>
                {vencido ? "Venció" : "Vence"} <span className="font-semibold text-foreground">{fmtVence(perfil.expira_en)}</span> ({cuantoFalta(perfil.expira_en, ahora)})
              </>
            ) : (
              "Sin hora de cierre."
            )}
          </p>

          <p className="text-sm font-medium text-foreground">Darle más tiempo</p>
          <div className="grid grid-cols-4 gap-2">
            {SUMAR.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setVence(sumarHoras(efectivo, h, ahora))}
                className="min-h-11 rounded-xl border border-border bg-card text-sm font-semibold text-foreground transition hover:border-primary/50 active:scale-[0.97]"
              >
                +{h} h
              </button>
            ))}
          </div>

          <div className="min-w-0">
            <Etiqueta htmlFor="vence-hora">O elegí día y hora exactos</Etiqueta>
            <input
              id="vence-hora"
              type="datetime-local"
              value={efectivo ? aInputLocal(new Date(efectivo)) : ""}
              min={aInputLocal(ahora)}
              onChange={(e) => e.target.value && setVence(limitar(new Date(e.target.value), ahora))}
              className={campoClass}
            />
            <p className="mt-1 text-xs text-muted-foreground">Sirve también para acortarlo. Máximo 7 días desde hoy.</p>
          </div>

          {vence && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/50 bg-primary/10 px-3 py-2.5">
              <p className="min-w-0 text-sm text-foreground">
                Nuevo cierre: <span className="font-semibold">{fmtVence(vence.toISOString())}</span>
                <span className="block text-xs text-muted-foreground">{cuantoFalta(vence.toISOString(), ahora)}</span>
              </p>
              <button type="button" onClick={() => setVence(null)} className="flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-acento hover:bg-accent">
                <RotateCcw className="size-3.5" /> Deshacer
              </button>
            </div>
          )}
        </section>
      )}

      <div className="min-w-0">
        <Etiqueta htmlFor="acc-nombre">Nombre</Etiqueta>
        <input id="acc-nombre" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} className={campoClass} />
      </div>

      <button type="button" onClick={guardar} disabled={!hayCambios || actualizar.isPending} className={botonPrimario}>
        {actualizar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Guardar cambios
      </button>

      <section aria-labelledby="pin-titulo" className="grid gap-2 border-t border-border pt-4">
        <h3 id="pin-titulo" className="font-semibold text-foreground">
          ¿Se perdió el PIN?
        </h3>
        <p className="text-sm text-muted-foreground">
          Por seguridad el PIN no se puede volver a ver. Le damos uno nuevo al mismo usuario; el anterior deja de servir.
        </p>
        {confirmarPin ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirmarPin(false)} className={botonSecundario}>
              Cancelar
            </button>
            <button type="button" onClick={darPin} disabled={pin.isPending} className={botonPrimario}>
              {pin.isPending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Sí, PIN nuevo
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmarPin(true)} className={botonSecundario}>
            <KeyRound className="size-4" /> Darle un PIN nuevo
          </button>
        )}
      </section>
    </div>
  )
}
