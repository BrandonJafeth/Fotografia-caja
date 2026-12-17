import { useMemo, useState } from "react"
import { Send, Share2, TrendingUp } from "lucide-react"
import { sileo } from "sileo"
import { useLugarActivo } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { Dato, Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { botonPrimario, botonSecundario, campoClass, panelClass, pildora, textoNaranja, textoVerde } from "@/shared/components/app/estilos"
import { fmtCRC, fmtFecha, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { SummaryCards } from "../components/SummaryCards"
import { SalesChart } from "../components/SalesChart"
import { useReporte } from "../hooks/useReporte"
import { resumir, textoReporte, urlWhatsApp } from "../utils/textoReporte"

type Preset = "hoy" | "7d" | "mes" | "mes-pasado" | "personalizado"

function rango(preset: Preset, desde: string, hasta: string): [string, string] {
  const hoy = new Date()
  if (preset === "hoy") return [hoyISO(hoy), hoyISO(hoy)]
  if (preset === "7d") {
    const d = new Date(hoy)
    d.setDate(d.getDate() - 6)
    return [hoyISO(d), hoyISO(hoy)]
  }
  if (preset === "mes") return [hoyISO(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hoyISO(hoy)]
  if (preset === "mes-pasado") {
    return [hoyISO(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)), hoyISO(new Date(hoy.getFullYear(), hoy.getMonth(), 0))]
  }
  return [desde, hasta]
}

const PRESETS: [Preset, string][] = [
  ["hoy", "Hoy"],
  ["7d", "7 días"],
  ["mes", "Este mes"],
  ["mes-pasado", "Mes pasado"],
  ["personalizado", "Fechas"],
]

export default function ReportesPage() {
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares()
  const [preset, setPreset] = useState<Preset>("mes")
  const [desdeP, setDesdeP] = useState(hoyISO)
  const [hastaP, setHastaP] = useState(hoyISO)
  const [desde, hasta] = rango(preset, desdeP, hastaP)

  const { data: filas = [], isLoading, isError } = useReporte(desde, hasta, lugarActivo)
  const r = useMemo(() => resumir(filas), [filas])
  const datosGrafico = useMemo(
    () =>
      [...filas].reverse().map((f) => ({
        label: f.evento.length > 12 ? `${f.evento.slice(0, 11)}…` : f.evento,
        income: f.ventas_total,
        expenses: f.gastos + f.costo_papel,
      })),
    [filas],
  )

  const nombreLugar = lugarActivo ? (lugares.find((l) => l.id === lugarActivo)?.nombre ?? "Lugar") : "Todos los lugares"
  const periodo = desde === hasta ? fmtFecha(desde) : `${fmtFecha(desde)} al ${fmtFecha(hasta)}`

  const enviar = async (modo: "whatsapp" | "compartir") => {
    const texto = textoReporte(`Reporte ${nombreLugar}`, periodo, filas)
    if (modo === "compartir" && navigator.share) {
      try {
        await navigator.share({ title: "Reporte", text: texto })
      } catch {
        // el usuario canceló
      }
      return
    }
    window.open(urlWhatsApp(texto), "_blank", "noopener")
  }

  const puedeCompartir = typeof navigator !== "undefined" && !!navigator.share

  return (
    <Pagina className="max-w-5xl">
      <PageHeader
        titulo="Reportes"
        subtitulo={`${nombreLugar} · ${periodo}`}
        ayuda="Cuánto se vendió y cuánto se ganó en las fechas que elijas. Ganancia = lo vendido − el papel usado − los gastos. Abajo podés copiar el resumen para mandarlo por WhatsApp."
      />

      <div data-tour="periodo" className={cn(panelClass, "flex flex-col gap-3 p-3")}>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-background p-1 sm:grid-cols-5">
          {PRESETS.map(([valor, texto]) => (
            <button key={valor} type="button" onClick={() => setPreset(valor)} className={cn(pildora(preset === valor), "w-full")}>
              {texto}
            </button>
          ))}
        </div>
        {preset === "personalizado" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Etiqueta htmlFor="desde">Desde</Etiqueta>
              <input id="desde" type="date" value={desdeP} max={hastaP} onChange={(e) => setDesdeP(e.target.value)} className={campoClass} />
            </div>
            <div>
              <Etiqueta htmlFor="hasta">Hasta</Etiqueta>
              <input id="hasta" type="date" value={hastaP} min={desdeP} onChange={(e) => setHastaP(e.target.value)} className={campoClass} />
            </div>
          </div>
        )}
      </div>

      <SummaryCards totalIncome={r.ventas} totalExpenses={r.gastos + r.costoPapel} balance={r.ganancia} isLoading={isLoading} />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <Dato titulo="Fotos" valor={r.fotos} />
        <Dato titulo="Efectivo" valor={fmtCRC(r.efectivo)} color={textoVerde} pequeño />
        <Dato titulo="SINPE" valor={fmtCRC(r.sinpe)} color={textoVerde} pequeño />
        <Dato titulo="Papel sucio" valor={`${r.papelSucio} hojas`} pequeño />
        <Dato titulo="Costo de papel" valor={fmtCRC(r.costoPapel)} color={textoNaranja} pequeño />
        <Dato titulo="Gastos" valor={fmtCRC(r.gastos)} color={textoNaranja} pequeño />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className={botonPrimario} disabled={filas.length === 0} onClick={() => enviar("whatsapp")}>
          <Send className="size-4" /> Enviar reporte
        </button>
        {puedeCompartir && (
          <button type="button" className={botonSecundario} disabled={filas.length === 0} onClick={() => enviar("compartir")}>
            <Share2 className="size-4" /> Compartir
          </button>
        )}
      </div>

      <SalesChart data={datosGrafico} titulo="Por evento" isLoading={isLoading} />

      {isError && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-center text-sm font-medium text-destructive">
          No se pudo cargar el reporte. Revisá la conexión.
        </div>
      )}

      {!isLoading && filas.length === 0 ? (
        <Vacio icono={<TrendingUp className="size-6" />} titulo="No hay eventos en estas fechas" />
      ) : (
        <ul data-tour="por-evento" className="grid grid-cols-1 gap-2.5">
          {filas.map((f) => (
            <li key={f.evento_id} className={cn(panelClass, "p-4")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground">{f.evento}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmtFecha(f.fecha)} · {f.lugar}
                  </p>
                </div>
                <p className={cn("shrink-0 text-lg font-bold", f.ganancia >= 0 ? textoVerde : textoNaranja)}>{fmtCRC(f.ganancia)}</p>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {f.fotos} fotos · {fmtCRC(f.ventas_total)} (efectivo {fmtCRC(f.efectivo)}, SINPE {fmtCRC(f.sinpe)}) · sucio {f.papel_sucio} · papel{" "}
                {fmtCRC(f.costo_papel)} · gastos {fmtCRC(f.gastos)}
              </p>
            </li>
          ))}
        </ul>
      )}
      {filas.length > 0 && (
        <button type="button" className="text-xs text-muted-foreground underline underline-offset-4" onClick={() => {
          void navigator.clipboard?.writeText(textoReporte(`Reporte ${nombreLugar}`, periodo, filas)).then(() => sileo.success({ title: "Copiado", duration: 1200 }))
        }}>
          Copiar texto del reporte
        </button>
      )}
    </Pagina>
  )
}
