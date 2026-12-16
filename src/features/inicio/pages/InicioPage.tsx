import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Banknote, CalendarDays, KeyRound, Printer, TrendingUp, Wallet, type LucideIcon } from "lucide-react"
import { useLugarActivo } from "@/features/auth/store/useSesionStore"
import { useEventos, useTurnosAbiertos } from "@/features/eventos/hooks/useEventos"
import type { TurnoConEvento } from "@/features/eventos/services/eventos.service"
import { useVentasTurno } from "@/features/ventas/hooks/useVentas"
import { useEstadoCorte } from "@/features/corte/hooks/useCorte"
import { useReporte } from "@/features/reports/hooks/useReporte"
import { OperacionesConError } from "@/features/ventas/components/OperacionesConError"
import { EstadoSync } from "@/shared/components/EstadoSync"
import { Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { panelClass, textoNaranja, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, fmtFecha, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"

function TurnoEnCurso({ turno, mostrarLugar }: { turno: TurnoConEvento; mostrarLugar: boolean }) {
  const { totales } = useVentasTurno(turno.id)
  const { data: corte } = useEstadoCorte(turno.id)
  // papel disponible = inicial − fotos (incluye pendientes del teléfono) − sucio
  const disponible =
    corte?.papel_inicial === null || corte?.papel_inicial === undefined
      ? null
      : corte.papel_inicial - Math.max(totales.fotos, corte.fotos_vendidas) - corte.papel_sucio

  return (
    <div className={cn(panelClass, "p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#708C3E] dark:text-[#A7D878]">Turno en curso</p>
          <p className="truncate text-lg font-bold text-gray-900 dark:text-white">
            {turno.eventos?.nombre} · {turno.nombre}
          </p>
          {mostrarLugar && <p className="text-sm text-gray-500 dark:text-white/50">{turno.lugares?.nombre}</p>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-xs text-gray-500 dark:text-white/45">Ventas</p>
          <p className={cn("text-lg font-bold", textoVerde)}>{fmtCRC(totales.total)}</p>
          <p className="text-xs text-gray-500 dark:text-white/45">{totales.ventas} ventas</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-white/45">Fotos</p>
          <p className="text-lg font-bold text-gray-900 dark:text-white">{totales.fotos}</p>
          {totales.pendientes > 0 && <p className={cn("text-xs", textoNaranja)}>{totales.pendientes} por subir</p>}
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-white/45">Papel disponible</p>
          <p className={cn("text-lg font-bold", disponible !== null && disponible < 20 ? textoNaranja : "text-gray-900 dark:text-white")}>
            {disponible ?? "—"}
          </p>
          {disponible === null && <p className="text-xs text-gray-500 dark:text-white/45">falta papel inicial</p>}
        </div>
      </div>
    </div>
  )
}

const ACCESOS: [string, string, LucideIcon][] = [
  ["/app/vender", "Vender", Banknote],
  ["/app/corte", "Corte", Printer],
  ["/app/eventos", "Eventos", CalendarDays],
  ["/app/gastos", "Gastos", Wallet],
  ["/app/reportes", "Reportes", TrendingUp],
  ["/app/accesos", "Accesos", KeyRound],
]

export default function InicioPage() {
  const lugarActivo = useLugarActivo()
  const { data: turnos = [], isLoading } = useTurnosAbiertos(lugarActivo)
  const { data: eventos = [] } = useEventos(lugarActivo)
  const abiertos = useMemo(() => eventos.filter((e) => !e.cerrado), [eventos])
  const [desde] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 60)
    return hoyISO(d)
  })
  const { data: reporte = [] } = useReporte(desde, null, lugarActivo, abiertos.length > 0)
  const ganancias = useMemo(() => new Map(reporte.map((r) => [r.evento_id, r])), [reporte])

  return (
    <Pagina>
      <PageHeader titulo="Inicio" />
      <OperacionesConError />

      {isLoading && turnos.length === 0 ? (
        <div className={cn(panelClass, "h-36 animate-pulse")} />
      ) : turnos.length === 0 ? (
        <Vacio icono={<CalendarDays className="size-6" />} titulo="No hay turnos abiertos" texto="Creá un evento y abrí un turno para vender.">
          <Link to="/app/eventos" className="mt-2 rounded-2xl bg-[#5B732E] px-4 py-2.5 text-sm font-semibold text-white">
            Ir a eventos
          </Link>
        </Vacio>
      ) : (
        turnos.map((t) => <TurnoEnCurso key={t.id} turno={t} mostrarLugar={!lugarActivo} />)
      )}

      {abiertos.length > 0 && (
        <div className={cn(panelClass, "divide-y divide-border/50 overflow-hidden")}>
          {abiertos.map((e) => {
            const r = ganancias.get(e.id)
            return (
              <div key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-gray-900 dark:text-white">{e.nombre}</p>
                  <p className="text-xs text-gray-500 dark:text-white/50">
                    {fmtFecha(e.fecha)}
                    {!lugarActivo && e.lugares ? ` · ${e.lugares.nombre}` : ""} · {r ? `${r.fotos} fotos, gastos ${fmtCRC(r.gastos + r.costo_papel)}` : "sin datos"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-gray-500 dark:text-white/45">Ganancia</p>
                  <p className={cn("font-bold", (r?.ganancia ?? 0) >= 0 ? textoVerde : textoNaranja)}>{fmtCRC(r?.ganancia ?? 0)}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        {ACCESOS.map(([url, texto, Icono]) => (
          <Link key={url} to={url} className={cn(panelClass, "group flex flex-col items-center gap-1.5 py-4 transition hover:bg-white/80 dark:hover:bg-white/10")}>
            <Icono className="size-7 text-gray-400 transition-transform group-hover:scale-110 dark:text-white/50" />
            <span className="text-sm font-bold text-gray-900 dark:text-white">{texto}</span>
          </Link>
        ))}
      </div>

      <EstadoSync />
    </Pagina>
  )
}
