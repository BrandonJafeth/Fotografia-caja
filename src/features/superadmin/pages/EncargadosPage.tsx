import { useMemo, useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ChevronRight, Loader2, MapPin, UserCheck, UserPlus, UserX, X } from "lucide-react"
import { sileo } from "sileo"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { useAtenderLugar, useLugares } from "@/features/lugares/hooks/useLugares"
import { useCambiarActivo, useCrearAcceso, useEncargados, useNombres } from "@/features/accesos/hooks/useAccesos"
import { EditarAcceso } from "@/features/accesos/components/EditarAcceso"
import { ResultadoAcceso } from "@/features/accesos/components/ResultadoAcceso"
import type { AccesoCreado } from "@/features/accesos/services/accesos.service"
import { Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { mensajeError } from "@/shared/lib/formato"
import type { Lugar, Perfil } from "@/shared/types/database.types"
import { Buscador } from "@/shared/components/app/Buscador"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { cn } from "@/shared/utils"
import { coincide, MUCHAS } from "@/shared/lib/buscar"

function NuevoEncargado({ lugar, onCreado, onCancelar }: { lugar: Lugar; onCreado: (a: AccesoCreado) => void; onCancelar: () => void }) {
  const crear = useCrearAcceso()
  const [nombre, setNombre] = useState("")

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) return
    try {
      onCreado(await crear.mutateAsync({ nombre: nombre.trim(), rol: "encargado", lugar_id: lugar.id }))
    } catch (err) {
      sileo.error({ title: "No se pudo crear el encargado", description: mensajeError(err) })
    }
  }

  return (
    <form onSubmit={enviar} className="mt-3 grid gap-3 border-t border-border pt-3">
      <div>
        <Etiqueta htmlFor={`enc-${lugar.id}`}>Nombre del encargado de {lugar.nombre}</Etiqueta>
        <input
          id={`enc-${lugar.id}`}
          autoFocus
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
          placeholder="ej. Ana Solís"
          className={campoClass}
          required
        />
      </div>
      <p className="text-xs text-muted-foreground">Se genera un usuario y un PIN de 6 dígitos. El encargado no vence; lo desactivás cuando ya no trabaje.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancelar} className={botonSecundario}>
          <X className="size-4" /> Cancelar
        </button>
        <button type="submit" className={botonPrimario} disabled={crear.isPending || !nombre.trim()}>
          {crear.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Crear
        </button>
      </div>
    </form>
  )
}

export default function EncargadosPage() {
  const { data: lugares = [], isLoading } = useLugares()
  const { data: perfiles = [] } = useEncargados()
  const cambiar = useCambiarActivo()
  const atender = useAtenderLugar()
  const miId = useSesionStore((s) => s.perfil?.id ?? null)
  const setLugar = useSesionStore((s) => s.setLugarSeleccionado)
  const navigate = useNavigate()
  const nombre = useNombres(lugares.map((l) => l.atendido_por))
  const [creandoEn, setCreandoEn] = useState<string | null>(null)
  const [creado, setCreado] = useState<AccesoCreado | null>(null)
  const [aCambiar, setACambiar] = useState<Perfil | null>(null)
  const [editando, setEditando] = useState<Perfil | null>(null)

  const porLugar = useMemo(() => {
    const m = new Map<string, Perfil[]>()
    for (const p of perfiles) {
      if (!p.lugar_id) continue
      m.set(p.lugar_id, [...(m.get(p.lugar_id) ?? []), p])
    }
    return m
  }, [perfiles])

  const ordenados = [...lugares].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre))
  // ?ver=sin viene del aviso del Resumen
  const [params] = useSearchParams()
  const [soloSin, setSoloSin] = useState(() => params.get("ver") === "sin")
  const [busqueda, setBusqueda] = useState("")
  const faltaEncargado = (l: Lugar) => l.activo && !l.atendido_por && !porLugar.get(l.id)?.some((p) => p.activo)
  const sin = lugares.filter(faltaEncargado).length
  const filtrados = ordenados.filter(
    (l) => (!soloSin || faltaEncargado(l) || l.id === creandoEn) && coincide(busqueda, l.nombre, ...(porLugar.get(l.id) ?? []).map((p) => p.nombre)),
  )
  const lista = useDeAPoco(filtrados, `${soloSin}|${busqueda}`, 20)

  const cambiarAtender = async (l: Lugar, perfilId: string | null) => {
    try {
      await atender.mutateAsync({ id: l.id, perfilId })
      sileo.success({ title: perfilId ? "Listo, lo atendés vos" : "Listo, ya no", duration: 1800 })
    } catch (e) {
      sileo.error({ title: "No se pudo cambiar", description: mensajeError(e) })
    }
  }

  return (
    <Pagina>
      <PageHeader
        titulo="Encargados"
        ayuda="El encargado maneja un lugar por vos: abre eventos y turnos, vende, corrige ventas y da acceso al personal de ese lugar. Puede haber uno o más por lugar. Si no hay nadie y te toca a vos, tocá “Lo atiendo yo”."
      />

      {creado && <ResultadoAcceso acceso={creado} onCerrar={() => setCreado(null)} />}

      {isLoading && lugares.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : lugares.length === 0 ? (
        <Vacio icono={<MapPin className="size-6" />} titulo="Primero creá un lugar" texto="Cada encargado pertenece a un lugar. Crealo en Lugares y precios." />
      ) : (
        <>
        {lugares.length > MUCHAS && <Buscador valor={busqueda} onCambio={setBusqueda} etiqueta="Buscar por lugar o encargado" />}
        {(soloSin || (sin > 0 && lugares.length > MUCHAS)) && (
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
            <button type="button" aria-pressed={!soloSin} onClick={() => setSoloSin(false)} className={cn(pildora(!soloSin), "min-h-11 px-2")}>
              Todos ({lugares.length})
            </button>
            <button type="button" aria-pressed={soloSin} onClick={() => setSoloSin(true)} className={cn(pildora(soloSin), "min-h-11 px-2")}>
              Sin encargado ({sin})
            </button>
          </div>
        )}
        {filtrados.length === 0 && <Vacio titulo={busqueda.trim() ? "Nada se llama así" : "Todos los lugares tienen encargado"} />}
        {lista.visibles.map((l) => {
          const encs = porLugar.get(l.id) ?? []
          const activos = encs.filter((p) => p.activo)
          return (
            <section key={l.id} aria-label={l.nombre} data-tour="encargado-lugar" className={cn(panelClass, "p-4", !l.activo && "apagado")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-min flex-1">
                  <h2 className="titular break-words text-xl leading-snug text-foreground">{l.nombre}</h2>
                  <p className={cn("text-xs", activos.length || l.atendido_por ? "text-muted-foreground" : "text-aviso")}>
                    {!l.activo ? "Lugar inactivo" : activos.length === 0 ? (l.atendido_por ? "Sin otro encargado" : "Sin encargado activo") : `${activos.length} ${activos.length === 1 ? "encargado" : "encargados"}`}
                  </p>
                </div>
                {l.activo && creandoEn !== l.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setCreado(null)
                      setCreandoEn(l.id)
                    }}
                    className="ml-auto flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-acento transition hover:border-primary/60"
                  >
                    <UserPlus className="size-4" /> Agregar
                  </button>
                )}
              </div>

              {l.activo && l.atendido_por && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <p className="min-w-0 break-words font-medium text-foreground">
                    {l.atendido_por === miId ? "Lo atendés vos" : `Lo atiende ${nombre(l.atendido_por)}`}
                  </p>
                  <button
                    type="button"
                    disabled={atender.isPending}
                    onClick={() => cambiarAtender(l, null)}
                    className="min-h-11 rounded-xl px-2.5 text-sm font-semibold text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    Quitar
                  </button>
                </div>
              )}
              {l.activo && l.atendido_por === miId && (
                <button
                  type="button"
                  onClick={() => {
                    setLugar(l.id)
                    navigate("/app/panel")
                  }}
                  className={cn(botonPrimario, "mt-2 w-full")}
                >
                  Ir a atenderlo <ChevronRight className="size-4" />
                </button>
              )}
              {l.activo && !l.atendido_por && creandoEn !== l.id && (
                <button type="button" disabled={atender.isPending} onClick={() => cambiarAtender(l, miId)} className={cn(botonSecundario, "mt-3 w-full")}>
                  <UserCheck className="size-4" /> Lo atiendo yo
                </button>
              )}

              {encs.length > 0 && (
                <ul className="mt-3 divide-y divide-border border-t border-border">
                  {encs.map((p) => (
                    <li key={p.id} className={cn("flex items-center gap-3 py-2.5", !p.activo && "apagado")}>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/40 text-sm font-semibold text-acento">
                        {p.nombre.trim().charAt(0).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditando(p)}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1 text-left transition hover:bg-accent"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-foreground">{p.nombre}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {p.usuario} · {p.activo ? "activo" : "desactivado"}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-acento">
                          <span className="max-sm:sr-only">Ajustar</span> <ChevronRight className="size-4" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setACambiar(p)}
                        className={cn(
                          "flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition",
                          p.activo ? "text-destructive hover:bg-destructive/10" : "text-exito hover:bg-exito/10",
                        )}
                      >
                        {p.activo ? <UserX className="size-4" /> : <UserCheck className="size-4" />}
                        <span className="max-sm:sr-only">{p.activo ? "Desactivar" : "Reactivar"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {creandoEn === l.id && (
                <NuevoEncargado
                  lugar={l}
                  onCancelar={() => setCreandoEn(null)}
                  onCreado={(a) => {
                    setCreandoEn(null)
                    setCreado(a)
                    window.scrollTo({ top: 0, behavior: "smooth" })
                  }}
                />
              )}
            </section>
          )
        })}
        <VerMas quedan={lista.quedan} paso={20} onClick={lista.verMas} />
        </>
      )}

      <p className="text-xs text-muted-foreground">
        ¿Un encargado olvidó su PIN? Tocalo y “Darle un PIN nuevo”: sigue siendo el mismo usuario.
      </p>

      <EditarAcceso
        perfil={editando}
        onCerrar={() => setEditando(null)}
        onPinNuevo={(a) => {
          setCreado(a)
          window.scrollTo({ top: 0, behavior: "smooth" })
        }}
      />

      <ConfirmModal
        open={!!aCambiar}
        onOpenChange={(o) => !o && setACambiar(null)}
        onConfirm={async () => {
          if (!aCambiar) return
          const activo = !aCambiar.activo
          try {
            await cambiar.mutateAsync({ id: aCambiar.id, activo })
            sileo.success({ title: `${aCambiar.nombre} ${activo ? "reactivado" : "desactivado"}`, duration: 1500 })
          } catch (e) {
            sileo.error({ title: "No se pudo cambiar", description: mensajeError(e) })
          }
          setACambiar(null)
        }}
        title={aCambiar?.activo ? "¿Desactivar este encargado?" : "¿Reactivar este encargado?"}
        description={
          aCambiar
            ? aCambiar.activo
              ? `${aCambiar.nombre} (${aCambiar.usuario}) ya no va a poder entrar.`
              : `${aCambiar.nombre} (${aCambiar.usuario}) va a poder entrar otra vez con su PIN.`
            : undefined
        }
        confirmText={aCambiar?.activo ? "Desactivar" : "Reactivar"}
        variant={aCambiar?.activo ? "destructive" : "default"}
      />
    </Pagina>
  )
}
