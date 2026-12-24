import { useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { CalendarRange, ChevronLeft, ChevronRight, TrendingUp } from "lucide-react"
import { useLugarActivo, useRolMenu, useSesionStore } from "@/features/auth/store/useSesionStore"
import { useLugares } from "@/features/lugares/hooks/useLugares"
import { Linea } from "@/shared/components/app/Linea"
import { Etiqueta, Pagina, PageHeader, Vacio } from "@/shared/components/app/Panel"
import { fmtMenos, resultado } from "@/shared/components/app/dinero"
import { campoClass, panelClass, pildora, textoGasto } from "@/shared/components/app/estilos"
import { fmtCRC, hoyISO } from "@/shared/lib/formato"
import { cn } from "@/shared/utils"
import { EnviarReporte } from "../components/EnviarReporte"
import { PorEvento } from "../components/PorEvento"
import { PorLugar } from "../components/PorLugar"
import { useReporte } from "../hooks/useReporte"
import { calcularPeriodo, type Modo } from "../utils/periodo"
import { cuantos, resumir } from "../utils/textoReporte"

const MODOS: [Modo, string][] = [
  ["dia", "Día"],
  ["semana", "Semana"],
  ["mes", "Mes"],
]

export default function ReportesPage() {
  const lugarActivo = useLugarActivo()
  const { data: lugares = [] } = useLugares()
  const setLugar = useSesionStore((st) => st.setLugarSeleccionado)
  const esSuper = useRolMenu() === "super_admin"
  // Fechas y evento abierto van en la dirección: al volver de Ventas o Gastos el reporte sigue igual
  const [params, setParams] = useSearchParams()
  const cambiar = (c: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(c)) {
          if (v === null) q.delete(k)
          else q.set(k, v)
        }
        return q
      },
      { replace: true },
    )
  const modo: Modo = MODOS.find(([m]) => m === params.get("ver"))?.[0] ?? "mes"
  const atras = Math.min(600, Math.max(0, Math.floor(Number(params.get("atras"))) || 0))
  const fecha = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(params.get(k) ?? "") ? params.get(k)! : hoyISO())
  const conFechas = params.has("desde")
  const desdeP = fecha("desde")
  const hastaP = fecha("hasta")
  const p = calcularPeriodo(modo, atras)
  const [desde, hasta] = conFechas ? [desdeP, hastaP] : [p.desde, p.hasta]

  const { data: filas = [], isLoading, isError } = useReporte(desde, hasta, lugarActivo)
  const r = useMemo(() => resumir(filas), [filas])
  const nombreLugar = lugarActivo ? (lugares.find((l) => l.id === lugarActivo)?.nombre ?? "Lugar") : "Todos los lugares"
  // Con un solo evento se abre de una vez; "ninguno" = lo cerró
  const abierto = params.get("evento") ?? (filas.length === 1 ? filas[0].evento_id : null)
  const verLugar = (id: string | null) => {
    setLugar(id)
    cambiar({ evento: null })
    window.scrollTo({ top: 0 })
  }
  const queda = resultado(r.ganancia)
  const sinDatos = !isLoading && !isError && filas.length === 0

  return (
    <Pagina className="max-w-5xl">
      <PageHeader
        titulo="Reportes"
        subtitulo={<span className="text-base font-semibold text-foreground">{nombreLugar}</span>}
        ayuda={
          esSuper
            ? "Cuánto se vendió y cuánto se ganó. Primero ves todo junto; tocá un lugar para entrar y ver sus ventas, corte de papel y gastos. Verde es lo que se ganó; naranja, lo que se gastó."
            : "Cuánto se vendió y cuánto se ganó. Tocá un evento para ver sus ventas, corte de papel y gastos. Verde es lo que se ganó; naranja, lo que se gastó."
        }
      />
      {esSuper && lugarActivo && (
        <button type="button" onClick={() => verLugar(null)} className="-my-2 -ml-2 flex min-h-11 w-fit items-center gap-1 rounded-lg px-2 text-base font-semibold text-acento hover:bg-accent">
          <ChevronLeft className="size-5" /> Ver todos los lugares
        </button>
      )}

      <section data-tour="periodo" aria-label="Fechas del reporte" className={cn(panelClass, "p-3")}>
        {conFechas ? (
          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <Etiqueta htmlFor="desde">Desde</Etiqueta>
                <input id="desde" type="date" value={desdeP} max={hastaP} onChange={(e) => e.target.value && cambiar({ desde: e.target.value })} className={campoClass} />
              </div>
              <div className="min-w-0">
                <Etiqueta htmlFor="hasta">Hasta</Etiqueta>
                <input id="hasta" type="date" value={hastaP} min={desdeP} onChange={(e) => e.target.value && cambiar({ hasta: e.target.value })} className={campoClass} />
              </div>
            </div>
            <button type="button" onClick={() => cambiar({ desde: null, hasta: null })} className="min-h-10 text-sm font-semibold text-acento">
              Volver a día / semana / mes
            </button>
          </div>
        ) : (
          <>
            <div role="radiogroup" aria-label="Ver por" className="grid grid-cols-3 gap-1 rounded-xl bg-background p-1">
              {MODOS.map(([valor, texto]) => (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={modo === valor}
                  onClick={() => cambiar({ ver: valor, atras: null })}
                  className={cn(pildora(modo === valor), "min-h-11 w-full px-1")}
                >
                  {texto}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => cambiar({ atras: String(atras + 1) })}
                aria-label="Anterior"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground hover:border-primary/50"
              >
                <ChevronLeft className="size-5" />
              </button>
              <div className="min-w-0 flex-1 text-center" aria-live="polite">
                <p className="titular truncate text-lg leading-tight text-foreground">{p.titulo}</p>
                <p className="text-xs text-muted-foreground">{p.detalle}</p>
              </div>
              <button
                type="button"
                onClick={() => cambiar({ atras: String(Math.max(0, atras - 1)) })}
                disabled={!p.haySiguiente}
                aria-label="Siguiente"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground hover:border-primary/50 disabled:invisible"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
            <button type="button" onClick={() => cambiar({ desde: p.desde, hasta: p.hasta })} className="mt-1 flex min-h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-acento">
              <CalendarRange className="size-4" /> Elegir otras fechas
            </button>
          </>
        )}
      </section>

      {isLoading && filas.length === 0 ? (
        <div className={cn(panelClass, "h-52 animate-pulse")} />
      ) : sinDatos ? (
        <Vacio icono={<TrendingUp className="size-6" />} titulo={lugarActivo ? `${nombreLugar} no tuvo eventos en estas fechas` : "No hubo eventos en estas fechas"} texto="Probá con la flecha de la izquierda para ver fechas anteriores." />
      ) : (
        <section aria-label="Resumen" className={cn(panelClass, "px-4 py-3")}>
          <div className="text-[1.05rem]">
            <Linea titulo="Vendido" detalle={cuantos(r.fotos, "foto", "fotos")} valor={fmtCRC(r.ventas)} />
            <Linea titulo="Se gastó" valor={fmtMenos(r.costoPapel + r.gastos)} color={textoGasto} />
          </div>
          <div className="mb-3 ml-3 border-l border-border pl-3 text-sm text-muted-foreground">
            <p className="flex items-baseline justify-between gap-3 py-0.5">
              <span>Papel{r.papelSucio ? ` (${cuantos(r.papelSucio, "hoja salió mal", "hojas salieron mal")})` : ""}</span>
              <span className="cifra shrink-0">{fmtCRC(r.costoPapel)}</span>
            </p>
            <p className="flex items-baseline justify-between gap-3 py-0.5">
              <span>Ayudantes, transporte y otros</span>
              <span className="cifra shrink-0">{fmtCRC(r.gastos)}</span>
            </p>
          </div>
          <div className={cn("-mx-1.5 flex flex-wrap items-baseline justify-between gap-x-3 rounded-xl px-3 py-2.5", r.ganancia < 0 ? "bg-destructive/10" : "bg-exito/10")}>
            <p className="text-lg font-semibold text-foreground">{queda.palabra}</p>
            <p className={cn("titular cifra ml-auto text-right text-3xl", queda.color)}>{queda.monto}</p>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Pagaron en efectivo <span className="cifra font-semibold text-foreground">{fmtCRC(r.efectivo)}</span> y por SINPE{" "}
            <span className="cifra font-semibold text-foreground">{fmtCRC(r.sinpe)}</span>
          </p>
        </section>
      )}

      {isError && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-center text-sm font-medium text-destructive">
          No se pudo cargar el reporte. Revisá la conexión.
        </div>
      )}

      {filas.length > 0 &&
        (lugarActivo ? (
          <PorEvento filas={filas} abierto={abierto} onAbrir={(id) => cambiar({ evento: id ?? "ninguno" })} />
        ) : (
          <PorLugar filas={filas} onEntrar={verLugar} />
        ))}

      {filas.length > 0 && <EnviarReporte lugar={nombreLugar} desde={desde} hasta={hasta} filas={filas} />}
    </Pagina>
  )
}
