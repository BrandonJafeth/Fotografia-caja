import { useState, type FormEvent } from "react"
import { CheckCircle2, Loader2, Lock, TriangleAlert, Wallet } from "lucide-react"
import { sileo } from "sileo"
import { Etiqueta } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass } from "@/shared/components/app/estilos"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { fmtCRC, mensajeError } from "@/shared/lib/formato"
import type { CierreCaja } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { cuadre } from "../cuadre"
import { useCerrarCaja, useNotaCierre } from "../hooks/useCaja"

/**
 * La caja es una por turno: quien tiene la plata cuenta lo de todos.
 * Cierre de caja "a ciegas": el cajero no ve cuánto efectivo debería tener.
 * Cuenta la plata, la escribe y el servidor dice si cuadra. Si no, explica qué pasó.
 */
export function CerrarCaja({
  turnoId,
  nombreTurno,
  cierre,
  porSubir,
  sinSenal,
  plegado = false,
}: {
  turnoId: string
  nombreTurno?: string
  cierre: CierreCaja | undefined
  /** ventas de este teléfono en este turno que todavía no subieron */
  porSubir: number
  sinSenal: boolean
  /** empieza como un solo botón (donde cerrar caja no es lo principal) */
  plegado?: boolean
}) {
  const miId = useSesionStore((s) => s.perfil?.id)
  const [abierto, setAbierto] = useState(!plegado)

  if (!cierre && !abierto) {
    return (
      <button type="button" data-tour="cerrar-caja" className={cn(botonSecundario, "w-full")} onClick={() => setAbierto(true)}>
        <Wallet className="size-5" /> Cerrar la caja de este turno
      </button>
    )
  }
  return (
    <section aria-label={nombreTurno ? `Cerrar caja · ${nombreTurno}` : "Cerrar caja"} data-tour="cerrar-caja" className={cn(panelClass, "p-4")}>
      <h2 className="flex items-center gap-2 font-semibold text-foreground">
        <Wallet className="size-5 text-acento" /> {cierre ? "Caja cerrada" : "Cerrar la caja"}
      </h2>
      {nombreTurno && <p className="text-xs text-muted-foreground">{nombreTurno}</p>}
      {cierre && cierre.cajero_id !== miId ? (
        <p className="mt-3 text-sm text-foreground/90">Otra persona ya contó y cerró la caja de este turno. No tenés que hacer nada más.</p>
      ) : cierre ? (
        <Resultado turnoId={turnoId} cierre={cierre} />
      ) : (
        <Conteo turnoId={turnoId} porSubir={porSubir} sinSenal={sinSenal} />
      )}
    </section>
  )
}

function Conteo({ turnoId, porSubir, sinSenal }: { turnoId: string; porSubir: number; sinSenal: boolean }) {
  const cerrar = useCerrarCaja()
  const [monto, setMonto] = useState("")
  const [confirmar, setConfirmar] = useState(false)
  const n = Number(monto) || 0
  const bloqueo = sinSenal ? "Se ocupa señal para cerrar la caja." : porSubir > 0 ? `Primero tienen que subir las ventas de este teléfono (faltan ${porSubir}).` : null

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (bloqueo || monto === "") return
    if (!confirmar) return setConfirmar(true)
    try {
      await cerrar.mutateAsync({ turnoId, efectivo: n })
    } catch (err) {
      sileo.error({ title: "No se pudo cerrar la caja", description: mensajeError(err) })
      setConfirmar(false)
    }
  }

  return (
    <form onSubmit={enviar} className="mt-3 grid grid-cols-1 gap-3">
      <p className="text-sm text-foreground/90">
        Al terminar, contá los billetes y monedas de la caja y escribí el total: <b className="font-semibold">todo el efectivo del turno</b>, también lo que
        vendieron otros. Lo de SINPE no se cuenta: ese ya está en la cuenta.
      </p>
      <div className="min-w-0">
        <Etiqueta htmlFor={`caja-${turnoId}`}>Efectivo que tengo (₡)</Etiqueta>
        <input
          id={`caja-${turnoId}`}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder="0"
          value={monto}
          onChange={(e) => {
            setMonto(e.target.value.replace(/\D/g, ""))
            setConfirmar(false)
          }}
          className={cn(campoClass, "cifra text-2xl font-semibold")}
        />
      </div>
      {bloqueo && <p className="text-sm text-aviso">{bloqueo}</p>}
      {confirmar && !bloqueo && (
        <p className="rounded-xl border border-aviso/40 bg-aviso/10 p-3 text-sm text-foreground">
          Vas a entregar <b className="cifra font-semibold">{fmtCRC(n)}</b> en efectivo. Al cerrar <b className="font-semibold">ya nadie puede vender en este turno</b>, y solo se manda una vez: revisá que contaste bien.
        </p>
      )}
      <div className={cn("grid gap-2", confirmar ? "grid-cols-2" : "grid-cols-1")}>
        {confirmar && (
          <button type="button" className={botonSecundario} onClick={() => setConfirmar(false)}>
            Volver a contar
          </button>
        )}
        <button type="submit" className={botonPrimario} disabled={!!bloqueo || monto === "" || cerrar.isPending}>
          {cerrar.isPending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
          {confirmar ? "Sí, cerrar caja" : "Cerrar caja"}
        </button>
      </div>
    </form>
  )
}

function Resultado({ turnoId, cierre }: { turnoId: string; cierre: CierreCaja }) {
  const nota = useNotaCierre()
  const [texto, setTexto] = useState(cierre.nota ?? "")
  const c = cuadre(cierre.diferencia)

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    if (!texto.trim()) return
    try {
      await nota.mutateAsync({ turnoId, nota: texto.trim() })
      sileo.success({ title: "Nota guardada", duration: 1500 })
    } catch (err) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(err) })
    }
  }

  return (
    <div className="mt-3 grid grid-cols-1 gap-3">
      <p className="text-sm text-muted-foreground">
        Entregaste <span className="cifra font-semibold text-foreground">{fmtCRC(cierre.efectivo_contado)}</span> en efectivo. La caja quedó cerrada: en este turno ya no se vende.
      </p>
      {c.tipo === "cuadra" ? (
        <p className="flex items-center gap-2 rounded-xl border border-exito/40 bg-exito/10 p-3 font-semibold text-exito">
          <CheckCircle2 className="size-5 shrink-0" /> La caja cuadra. ¡Listo!
        </p>
      ) : (
        <>
          <p className="flex items-start gap-2 rounded-xl border border-aviso/40 bg-aviso/10 p-3 text-sm text-foreground">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-aviso" />
            <span>
              <b className="font-semibold">
                {c.tipo === "falta" ? "Faltan" : "Sobran"} <span className="cifra">{fmtCRC(c.monto)}</span>
              </b>
              . Contá de nuevo y escribí qué pasó (un vuelto mal dado, una venta que no se anotó…).
            </span>
          </p>
          <form onSubmit={guardar} className="grid grid-cols-1 gap-2">
            <Etiqueta htmlFor={`nota-${turnoId}`}>¿Qué pasó?</Etiqueta>
            <textarea
              id={`nota-${turnoId}`}
              rows={2}
              maxLength={300}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className={cn(campoClass, "resize-none")}
            />
            <button type="submit" className={botonSecundario} disabled={!texto.trim() || texto.trim() === (cierre.nota ?? "") || nota.isPending}>
              {nota.isPending && <Loader2 className="size-4 animate-spin" />} Guardar nota
            </button>
          </form>
        </>
      )}
    </div>
  )
}
