import { useState, type FormEvent } from "react"
import { Copy, KeyRound, Loader2, MessageCircle, UserPlus, UserX } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { Etiqueta, Pagina, PageHeader, Panel, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora } from "@/shared/components/app/estilos"
import { ConfirmModal } from "@/shared/components/ui/confirm-modal"
import { NOMBRE_ROL } from "@/shared/components/layout/menu"
import { APP_NOMBRE } from "@/shared/constants/marca"
import { mensajeError } from "@/shared/lib/formato"
import type { Perfil } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useCambiarActivo, useCrearAcceso, usePerfiles } from "../hooks/useAccesos"
import type { AccesoCreado, NuevoAcceso } from "../services/accesos.service"

const fmtVence = (iso: string) =>
  new Date(iso).toLocaleString("es-CR", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })

function vencido(p: Perfil) {
  return !!p.expira_en && new Date(p.expira_en).getTime() <= Date.now()
}

function textoAcceso(a: AccesoCreado) {
  const url = window.location.origin
  return [
    `*${APP_NOMBRE}*`,
    `Rol: ${NOMBRE_ROL[a.rol]}`,
    `Usuario: ${a.usuario}`,
    `PIN: ${a.pin}`,
    a.expira_en ? `Vence: ${fmtVence(a.expira_en)}` : "",
    `Entrar: ${url}`,
  ]
    .filter(Boolean)
    .join("\n")
}

function ResultadoAcceso({ acceso, onCerrar }: { acceso: AccesoCreado; onCerrar: () => void }) {
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`Usuario: ${acceso.usuario}\nPIN: ${acceso.pin}`)
      sileo.success({ title: "Copiado", duration: 1200 })
    } catch {
      sileo.error({ title: "No se pudo copiar" })
    }
  }
  return (
    <div className="rounded-3xl border-2 border-[#708C3E] bg-[#708C3E]/10 p-5 text-center dark:border-[#A7D878] dark:bg-[#A7D878]/10">
      <p className="text-sm font-semibold text-gray-600 dark:text-white/60">Acceso creado · {NOMBRE_ROL[acceso.rol]}</p>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-white/50">Usuario</p>
      <p className="select-all text-3xl font-bold text-gray-900 dark:text-white">{acceso.usuario}</p>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-white/50">PIN</p>
      <p className="select-all text-5xl font-bold tracking-[0.2em] tabular-nums text-gray-900 dark:text-white">{acceso.pin}</p>
      {acceso.expira_en && <p className="mt-3 text-sm text-gray-600 dark:text-white/60">Vence {fmtVence(acceso.expira_en)}</p>}
      <p className="mt-1 text-xs text-gray-500 dark:text-white/45">El PIN no se vuelve a mostrar. Copialo o compartilo ahora.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className={botonSecundario} onClick={copiar}>
          <Copy className="size-4" /> Copiar
        </button>
        <a className={botonPrimario} href={`https://wa.me/?text=${encodeURIComponent(textoAcceso(acceso))}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="size-4" /> WhatsApp
        </a>
      </div>
      <button type="button" onClick={onCerrar} className="mt-3 text-sm font-semibold text-gray-500 underline dark:text-white/50">
        Listo
      </button>
    </div>
  )
}

function NuevoAccesoForm({ onCreado }: { onCreado: (a: AccesoCreado) => void }) {
  const rol = useSesionStore((s) => s.perfil!.rol)
  const esSuper = rol === "super_admin"
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares(esSuper)
  const crear = useCrearAcceso()
  const [nombre, setNombre] = useState("")
  const [rolNuevo, setRolNuevo] = useState<NuevoAcceso["rol"]>("cajero")
  const [lugarId, setLugarId] = useState("")
  const [horas, setHoras] = useState("16")

  const lugarFinal = esSuper ? lugarActivo ?? lugarId : undefined
  const roles: NuevoAcceso["rol"][] = esSuper ? ["cajero", "impresor", "encargado"] : ["cajero", "impresor"]

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || (esSuper && !lugarFinal)) return
    try {
      const a = await crear.mutateAsync({
        nombre: nombre.trim(),
        rol: rolNuevo,
        lugar_id: lugarFinal || undefined,
        horas: esSuper && rolNuevo !== "encargado" ? Number(horas) || 16 : undefined,
      })
      setNombre("")
      onCreado(a)
    } catch (err) {
      sileo.error({ title: "No se pudo crear el acceso", description: mensajeError(err) })
    }
  }

  return (
    <Panel>
      <form onSubmit={enviar} className="grid gap-3">
        <p className="font-bold text-gray-900 dark:text-white">Nuevo acceso</p>
        <div>
          <Etiqueta htmlFor="ac-nombre">Nombre</Etiqueta>
          <input id="ac-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="ej. María Pérez" className={campoClass} required />
        </div>
        <div>
          <Etiqueta>Rol</Etiqueta>
          <div className="flex gap-1 rounded-2xl bg-gray-100/60 p-1 dark:bg-white/5">
            {roles.map((r) => (
              <button key={r} type="button" onClick={() => setRolNuevo(r)} className={cn(pildora(rolNuevo === r), "flex-1")}>
                {NOMBRE_ROL[r]}
              </button>
            ))}
          </div>
        </div>
        {esSuper && (
          <div className="grid grid-cols-2 gap-3">
            {!lugarActivo && (
              <div className={rolNuevo === "encargado" ? "col-span-2" : ""}>
                <Etiqueta htmlFor="ac-lugar">Lugar</Etiqueta>
                <select id="ac-lugar" value={lugarId} onChange={(e) => setLugarId(e.target.value)} className={campoClass} required>
                  <option value="">Elegí</option>
                  {lugares.filter((l) => l.activo).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {rolNuevo !== "encargado" && (
              <div>
                <Etiqueta htmlFor="ac-horas">Horas</Etiqueta>
                <input id="ac-horas" inputMode="numeric" value={horas} onChange={(e) => setHoras(e.target.value.replace(/\D/g, ""))} className={campoClass} />
              </div>
            )}
          </div>
        )}
        <p className="text-xs text-gray-500 dark:text-white/45">
          {rolNuevo === "encargado" ? "El encargado no vence." : `Vence en ${esSuper ? Number(horas) || 16 : 16} horas.`} Se genera un usuario y un PIN de 6 dígitos.
        </p>
        <button type="submit" className={botonPrimario} disabled={crear.isPending || !nombre.trim() || (esSuper && !lugarFinal)}>
          {crear.isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Crear acceso
        </button>
      </form>
    </Panel>
  )
}

export default function AccesosPage() {
  const miId = useSesionStore((s) => s.perfil!.id)
  const miRol = useSesionStore((s) => s.perfil!.rol)
  const lugarActivo = useLugarActivo()
  const { data: perfiles = [], isLoading } = usePerfiles(lugarActivo)
  const { data: lugares = [] } = useLugares()
  const cambiar = useCambiarActivo()
  const [creado, setCreado] = useState<AccesoCreado | null>(null)
  const [desactivar, setDesactivar] = useState<Perfil | null>(null)
  const nombreLugar = (id: string | null) => lugares.find((l) => l.id === id)?.nombre ?? ""

  return (
    <Pagina>
      <PageHeader titulo="Accesos" subtitulo="Usuario + PIN para cajeros e impresores" />
      {creado ? <ResultadoAcceso acceso={creado} onCerrar={() => setCreado(null)} /> : <NuevoAccesoForm onCreado={setCreado} />}

      {isLoading && perfiles.length === 0 ? (
        <div className={cn(panelClass, "h-32 animate-pulse")} />
      ) : perfiles.length === 0 ? (
        <Vacio icono={<KeyRound className="size-6" />} titulo="Sin accesos creados" />
      ) : (
        <ul className={cn(panelClass, "divide-y divide-border/50 overflow-hidden")}>
          {perfiles.map((p) => {
            const vencio = vencido(p)
            const inactivo = !p.activo || vencio
            return (
              <li key={p.id} className={cn("flex items-center gap-3 px-4 py-3", inactivo && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-gray-900 dark:text-white">
                    {p.nombre} <span className="font-normal text-gray-500 dark:text-white/50">· {NOMBRE_ROL[p.rol]}</span>
                  </p>
                  <p className="truncate text-xs text-gray-500 dark:text-white/50">
                    {p.usuario}
                    {!lugarActivo && p.lugar_id ? ` · ${nombreLugar(p.lugar_id)}` : ""}
                    {" · "}
                    {!p.activo ? "Desactivado" : vencio ? "Vencido" : p.expira_en ? `vence ${fmtVence(p.expira_en)}` : "no vence"}
                  </p>
                </div>
                {p.activo && !vencio && p.id !== miId && (miRol === "super_admin" || p.rol !== "encargado") && (
                  <button
                    type="button"
                    onClick={() => setDesactivar(p)}
                    className="flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <UserX className="size-4" /> Desactivar
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmModal
        open={!!desactivar}
        onOpenChange={(o) => !o && setDesactivar(null)}
        onConfirm={async () => {
          if (!desactivar) return
          try {
            await cambiar.mutateAsync({ id: desactivar.id, activo: false })
            sileo.success({ title: `${desactivar.nombre} desactivado`, duration: 1500 })
          } catch (e) {
            sileo.error({ title: "No se pudo desactivar", description: mensajeError(e) })
          }
          setDesactivar(null)
        }}
        title="¿Desactivar este acceso?"
        description={desactivar ? `${desactivar.nombre} (${desactivar.usuario}) ya no va a poder entrar ni vender.` : undefined}
        confirmText="Desactivar"
        variant="destructive"
      />
    </Pagina>
  )
}
