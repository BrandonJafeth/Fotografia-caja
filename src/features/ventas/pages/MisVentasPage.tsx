import { useState } from "react"
import { ReceiptText } from "lucide-react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { Dato, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, inicioDelDia } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import { useMisVentas } from "../hooks/useVentas"
import { VentaFila } from "../components/VentaFila"
import { BotonCorregir } from "../components/BotonCorregir"
import { CorregirVenta } from "../components/CorregirVenta"
import { sePuedeCorregir, type VentaVista } from "../unirVentas"
import { VerMas } from "@/shared/components/app/VerMas"
import { useDeAPoco } from "@/shared/hooks/useDeAPoco"

export default function MisVentasPage() {
  const perfilId = useSesionStore((s) => s.perfil?.id ?? null)
  const [desde] = useState(() => inicioDelDia().toISOString())
  const lugarId = useSesionStore((s) => s.perfil?.lugar_id ?? null)
  const { ventas, totales, isLoading } = useMisVentas(perfilId, desde)
  const lista = useDeAPoco(ventas, desde)
  const { data: abiertos, isSuccess: turnosCargados } = useTurnosAbiertos(lugarId)
  const [corrigiendo, setCorrigiendo] = useState<VentaVista | null>(null)
  // Ya subida: el cajero la corrige mientras el turno siga abierto (después, el encargado)
  const puede = (v: VentaVista) =>
    sePuedeCorregir(v) && (v.estado !== "subida" || !turnosCargados || !!abiertos?.some((t) => t.id === v.turno_id))

  return (
    <Pagina>
      <PageHeader
        titulo="Mis ventas"
        ayuda="Las ventas que hiciste hoy. Si te equivocaste en la cantidad o en la forma de pago, tocá Corregir: nada se borra, la venta vieja queda anulada con el motivo."
      />
      <div data-tour="totales" className="grid grid-cols-3 gap-2.5">
        <Dato titulo="Ventas" valor={totales.ventas} />
        <Dato titulo="Fotos" valor={totales.fotos} />
        <Dato titulo="Total" valor={fmtCRC(totales.total)} color={textoVerde} pequeño />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Dato titulo="Efectivo" valor={fmtCRC(totales.efectivo)} pequeño />
        <Dato titulo="SINPE" valor={fmtCRC(totales.sinpe)} pequeño />
      </div>
      <EstadoSync />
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
