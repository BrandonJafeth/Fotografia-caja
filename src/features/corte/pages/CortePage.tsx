import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { EyeOff, Loader2, Lock, Printer } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useTurnosConElegido } from "@/features/eventos/hooks/useEventos"
import { SelectorTurno } from "@/features/eventos/components/SelectorTurno"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { BotonVolver } from "@/shared/components/app/BotonVolver"
import { Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, textoNaranja, textoVerde } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { useOutboxStore } from "@/shared/offline/outboxApp"
import { mensajeError } from "@/shared/lib/formato"
import type { EstadoCorte } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useEstadoCorte, useRegistrarCorte } from "../hooks/useCorte"
import { cuentaPapel } from "../services/corte.service"

const aNumero = (s: string): number | null => (s.trim() === "" ? null : Math.max(0, Math.floor(Number(s)) || 0))
const aTexto = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n))

function CampoPapel({ id, etiqueta, valor, onCambio, deshabilitado, ayuda }: {
  id: string
  etiqueta: string
  valor: string
  onCambio: (v: string) => void
  deshabilitado?: boolean
  ayuda?: string
}) {
  return (
    <div>
      <Etiqueta htmlFor={id}>{etiqueta}</Etiqueta>
      <input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        value={valor}
        disabled={deshabilitado}
        onChange={(e) => onCambio(e.target.value.replace(/\D/g, ""))}
        className={cn(campoClass, "text-center text-2xl font-bold tabular-nums disabled:opacity-60")}
      />
      {ayuda && <p className="mt-1 text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  )
}

/** Formulario; se monta de nuevo (key) cuando cambia el turno o llegan datos del servidor. */
function FormCorte({ turno, estado }: { turno: TurnoConEvento; estado: EstadoCorte | null }) {
  const usuarioId = useSesionStore((s) => s.perfil!.id)
  const rol = useSesionStore((s) => s.perfil!.rol)
  const registrar = useRegistrarCorte()
  const cortePendiente = useOutboxStore((s) => s.pendientes.some((o) => o.tipo === "corte" && o.datos.p_turno === turno.id))

  const [inicial, setInicial] = useState(aTexto(estado?.papel_inicial ?? turno.papel_inicial))
  const [sucio, setSucio] = useState(aTexto(estado?.papel_sucio ?? turno.papel_sucio))
  const [final, setFinal] = useState(aTexto(estado?.papel_final ?? turno.papel_final))
  const [confirmarCierre, setConfirmarCierre] = useState(false)

  const cerrado = turno.estado === "cerrado"
  const soloLectura = cerrado && rol === "impresor"
  // Corte a ciegas: el impresor no ve fotos vendidas ni si cuadra (SQL 004 tampoco se lo manda)
  const ciego = useRolMenu() === "impresor"
  const fotos = estado?.fotos_vendidas ?? 0
  const { esperado, diferencia } = cuentaPapel(aNumero(inicial), fotos, aNumero(sucio) ?? 0, aNumero(final))
  const cuadra = diferencia === 0

  const guardar = async (cerrar: boolean) => {
    try {
      const r = await registrar.mutateAsync({
        turnoId: turno.id,
        inicial: aNumero(inicial),
        sucio: aNumero(sucio) ?? 0,
        final: aNumero(final),
        cerrar,
        usuarioId,
      })
      if (!r || r.detenidaPorRed) {
        sileo.warning({ title: "Guardado en el teléfono", description: "Se sube cuando vuelva la señal.", duration: 2500 })
      } else if (r.conError > 0) {
        sileo.error({ title: "El servidor no aceptó el corte", description: "Revisalo en Ventas → operaciones con error." })
      } else {
        sileo.success({ title: cerrar ? "Turno cerrado" : "Corte guardado", duration: 1500 })
      }
    } catch (e) {
      sileo.error({ title: "No se pudo guardar", description: mensajeError(e) })
    }
  }

  return (
    <>
      <div data-tour="papel" className="grid grid-cols-3 items-end gap-2.5">
        <CampoPapel id="inicial" etiqueta="Papel inicial" valor={inicial} onCambio={setInicial} deshabilitado={soloLectura} />
        <CampoPapel id="sucio" etiqueta="Sucio" valor={sucio} onCambio={setSucio} deshabilitado={soloLectura} />
        <CampoPapel id="final" etiqueta="Papel final" valor={final} onCambio={setFinal} deshabilitado={soloLectura} />
      </div>

      {ciego ? (
        <div data-tour="corte-ciego" className={cn(panelClass, "flex gap-3 p-4 text-sm text-muted-foreground")}>
          <EyeOff className="mt-0.5 size-4 shrink-0 text-acento" aria-hidden />
          <p>
            {cerrado
              ? "Corte entregado. El encargado revisa si el papel cuadró con lo vendido."
              : "Contá las hojas con calma y anotá lo que ves. Si cuadra o no con lo vendido lo revisa el encargado."}
          </p>
        </div>
      ) : (
        <>
        <div data-tour="cuenta-papel" className={cn(panelClass, "grid grid-cols-3 divide-x divide-border p-0")}>
          <div className="flex min-w-0 flex-col justify-between px-1.5 py-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground">Fotos vendidas</p>
            <p className="mt-1 cifra text-3xl font-bold text-foreground">{fotos}</p>
          </div>
          <div className="flex min-w-0 flex-col justify-between px-1.5 py-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground">Papel esperado</p>
            <p className="mt-1 cifra text-3xl font-bold text-foreground">{esperado ?? "—"}</p>
          </div>
          <div className="flex min-w-0 flex-col justify-between px-1.5 py-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground">Diferencia</p>
            <p className={cn("mt-1 cifra text-3xl font-bold", diferencia === null ? "text-muted-foreground" : cuadra ? textoVerde : textoNaranja)}>
              {diferencia === null ? "—" : diferencia > 0 ? `+${diferencia}` : diferencia}
            </p>
          </div>
        </div>
        {diferencia !== null && (
          <p className={cn("-mt-2 text-center text-sm font-semibold", cuadra ? textoVerde : textoNaranja)}>
            {cuadra ? "El papel cuadra" : diferencia > 0 ? `Sobran ${diferencia} hojas` : `Faltan ${-diferencia} hojas`}
          </p>
        )}
        </>
      )}
      {cortePendiente && <p className={cn("text-center text-sm", textoNaranja)}>Hay un corte guardado sin subir todavía.</p>}

      {soloLectura ? (
        <div className={cn(panelClass, "flex items-center justify-center gap-2 p-4 text-sm font-semibold text-muted-foreground")}>
          <Lock className="size-4" /> Turno cerrado
        </div>
      ) : (
        <div data-tour="guardar-corte" className="grid grid-cols-2 gap-2.5">
          <button type="button" className={botonSecundario} disabled={registrar.isPending} onClick={() => guardar(false)}>
            {registrar.isPending && <Loader2 className="size-4 animate-spin" />} Guardar
          </button>
          <button
            type="button"
            className={botonPrimario}
            disabled={registrar.isPending || aNumero(inicial) === null || aNumero(final) === null}
            onClick={() => setConfirmarCierre(true)}
          >
            {cerrado ? "Guardar cerrado" : "Cerrar turno"}
          </button>
        </div>
      )}

      <ConfirmModal
        open={confirmarCierre}
        onOpenChange={setConfirmarCierre}
        onConfirm={() => {
          setConfirmarCierre(false)
          void guardar(true)
        }}
        title="¿Cerrar el turno?"
        description={`Ya no se podrán registrar ventas nuevas en ${turno.nombre}. Las ventas hechas antes del cierre que no se hayan subido se aceptan igual.`}
        confirmText="Cerrar turno"
        variant="default"
      />
    </>
  )
}

export default function CortePage() {
  const lugarActivo = useLugarActivo()
  const ciego = useRolMenu() === "impresor"
  // ?turno=… viene del reporte, de Eventos o del Resumen
  const [params] = useSearchParams()
  const [elegido, setElegido] = useState<string | null>(() => params.get("turno"))
  const { turnos, isLoading } = useTurnosConElegido(lugarActivo, elegido)
  const turnoId = useMemo(() => {
    if (isLoading) return null
    if (elegido && turnos.some((t) => t.id === elegido)) return elegido
    return (turnos.find((t) => t.estado === "abierto") ?? turnos[0])?.id ?? null
  }, [elegido, turnos, isLoading])
  const turno = turnos.find((t) => t.id === turnoId) ?? null
  const { data: estado, isLoading: cargandoEstado, dataUpdatedAt } = useEstadoCorte(turnoId)

  return (
    <Pagina className="max-w-xl">
      <BotonVolver />
      <PageHeader
        titulo="Corte de papel"
        ayuda={
          ciego ? (
            <>
              Al terminar el turno contá el papel: <b className="font-semibold">hojas con que empezaste, hojas que salieron mal y hojas que quedan</b>. Anotá lo que
              ves; la cuenta con lo vendido la hace el encargado.
            </>
          ) : (
            <>
              Al terminar el turno se cuenta el papel para saber si cuadra. La cuenta es: <b className="font-semibold">papel con que empezó − fotos vendidas − hojas que salieron mal = papel que debería quedar</b>. Si sobra o falta, la app lo avisa. El impresor no ve las fotos vendidas ni si cuadra: cuenta a ciegas.
            </>
          )
        }
      />
      {!isLoading && turnos.length === 0 ? (
        <Vacio icono={<Printer className="size-6" />} titulo="No hay turnos" texto="El encargado tiene que abrir un turno primero." />
      ) : (
        <>
          <SelectorTurno turnos={turnos} valor={turnoId} onCambio={setElegido} mostrarLugar={!lugarActivo} />
          {turno && (cargandoEstado && !estado ? (
            <div className={cn(panelClass, "h-48 animate-pulse")} />
          ) : (
            <FormCorte key={`${turno.id}-${turno.estado}-${dataUpdatedAt}`} turno={turno} estado={estado ?? null} />
          ))}
        </>
      )}
      <EstadoSync />
    </Pagina>
  )
}
