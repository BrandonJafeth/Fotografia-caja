import { useMemo, useState } from "react"
import { ReceiptText } from "lucide-react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { Dato, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass } from "@/shared/components/app/estilos"
import { fmtCRC, inicioDelDia } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import { useMisVentas } from "../hooks/useVentas"
import { VentaFila } from "../components/VentaFila"
import { BotonCorregir } from "../components/BotonCorregir"
import { OperacionesConError } from "../components/OperacionesConError"
import { CorregirVenta } from "../components/CorregirVenta"
import { sePuedeCorregir, type VentaVista } from "../unirVentas"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"
import { useNetwork } from "@/shared/hooks/useNetwork"
import { CerrarCaja } from "@/features/caja/components/CerrarCaja"
import { useCierres } from "@/features/caja/hooks/useCaja"
import { cierreDeCaja, porSubirPorTurno } from "@/features/caja/cajaCerrada"

export default function MisVentasPage() {
  const perfilId = useSesionStore((s) => s.perfil?.id ?? null)
  const [desde] = useState(() => inicioDelDia().toISOString())
  const lugarId = useSesionStore((s) => s.perfil?.lugar_id ?? null)
  const { ventas, totales, isLoading } = useMisVentas(perfilId, desde)
  const lista = useDeAPoco(ventas, desde)
  const { data: abiertos, isSuccess: turnosCargados } = useTurnosAbiertos(lugarId)
  const [corrigiendo, setCorrigiendo] = useState<VentaVista | null>(null)
  const { isOnline } = useNetwork()

  // Turnos en los que vendió hoy: cada uno se cierra con su propio conteo de efectivo
  const turnosHoy = useMemo(() => porSubirPorTurno(ventas), [ventas])
  const idsTurnos = useMemo(() => [...turnosHoy.keys()], [turnosHoy])
  const { data: cierres = [] } = useCierres(idsTurnos)
  const nombreTurno = (id: string) => {
    const t = abiertos?.find((x) => x.id === id)
    return t ? `${t.eventos?.nombre ?? "Evento"} · ${t.nombre}` : "Turno ya cerrado"
  }
  // Ya subida: el cajero la corrige mientras el turno siga abierto y no se haya cerrado la caja (después, el encargado)
  const puede = (v: VentaVista) =>
    sePuedeCorregir(v) &&
    !cierreDeCaja(cierres, v.turno_id, perfilId) &&
    (v.estado !== "subida" || !turnosCargados || !!abiertos?.some((t) => t.id === v.turno_id))

  return (
    <Pagina>
      <PageHeader
        titulo="Mis ventas"
        ayuda="Tus ventas de hoy. Si te equivocaste, tocá Corregir. Al terminar el turno, quien tiene la plata cuenta el efectivo y cierra la caja: la app dice si cuadra. Después de cerrarla ya no se vende en ese turno."
      />
      <OperacionesConError />
      {/* Cierre a ciegas: el cajero no ve cuánto efectivo debería tener; lo cuenta al final */}
      <div data-tour="totales" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <Dato titulo="Ventas" valor={totales.ventas} />
        <Dato titulo="Fotos" valor={totales.fotos} />
        <div className="col-span-2 sm:col-span-1">
          <Dato titulo="Cobrado por SINPE" valor={fmtCRC(totales.sinpe)} />
        </div>
      </div>
      <EstadoSync />
      {idsTurnos.map((id) => (
        <CerrarCaja
          key={id}
          turnoId={id}
          nombreTurno={nombreTurno(id)}
          cierre={cierreDeCaja(cierres, id, perfilId)}
          porSubir={turnosHoy.get(id) ?? 0}
          sinSenal={!isOnline}
        />
      ))}
      {isLoading && ventas.length === 0 ? (
        <div className={cn(panelClass, "h-40 animate-pulse")} />
      ) : ventas.length === 0 ? (
        <Vacio icono={<ReceiptText className="size-6" />} titulo="Todavía no hay ventas hoy" />
      ) : (
        <ul data-tour="lista-ventas" className={cn(panelClass, "divide-y divide-border overflow-hidden")}>
          {lista.visibles.map((v) => (
            <VentaFila key={v.id} venta={v} accion={puede(v) ? <BotonCorregir onClick={() => setCorrigiendo(v)} /> : null} />
          ))}
        </ul>
      )}
      <VerMas quedan={lista.quedan} onClick={lista.verMas} />
      <CorregirVenta venta={corrigiendo} onCerrar={() => setCorrigiendo(null)} />
    </Pagina>
  )
}
