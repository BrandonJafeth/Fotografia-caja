import { Etiqueta } from "@/shared/components/app/Panel"
import { campoClass, pildora } from "@/shared/components/app/estilos"
import { Linea } from "@/shared/components/app/Linea"
import { fmtCRC } from "@/shared/lib/formato"
import type { Evento } from "@/shared/types/database.types"
import { cn } from "@/shared/utils"
import { useHistorial } from "../hooks/useHistorial"
import { aNumero, conComa, estimar, estimarSinPersonas, sugerir, TIPOS_EVENTO, type Estimado } from "../utils/estimado"
import type { ValoresEstimado } from "../utils/valoresEstimado"

const num = (n: number) => n.toLocaleString("es-CR")
const enEventos = (n: number, base: "parecidos" | "lugar") =>
  `En ${n} ${n === 1 ? "evento" : "eventos"} ${base === "parecidos" ? (n === 1 ? "parecido" : "parecidos") : "de este lugar"}`

/** Qué se celebra: con el tipo, la app compara con eventos iguales. */
export function ElegirTipo({ valor, onCambio }: { valor: Evento["tipo"]; onCambio: (v: string | null) => void }) {
  return (
    <div data-tour="tipo-evento">
      <p className="mb-1.5 text-sm font-medium text-muted-foreground">¿Qué es?</p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {TIPOS_EVENTO.map((t) => (
          <button
            key={t.clave}
            type="button"
            aria-pressed={valor === t.clave}
            onClick={() => onCambio(valor === t.clave ? null : t.clave)}
            className={cn(pildora(valor === t.clave), "min-h-11 border border-border px-2")}
          >
            {t.nombre}
          </button>
        ))}
      </div>
    </div>
  )
}

function Resultado({ e }: { e: Estimado }) {
  return (
    <div aria-live="polite" className="rounded-xl bg-background px-3.5 py-2.5">
      <Linea titulo="Lo más probable" valor={`${num(e.fotos)} fotos`} />
      <Linea titulo="Si se vende bien" valor={`${num(e.alto)} fotos`} />
      <Linea signo="+" titulo="Hojas que salen mal" valor={num(e.extra)} />
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 border-t border-border pt-2">
        <p className="font-semibold text-foreground">Papel para llevar</p>
        <p className="titular cifra ml-auto text-2xl text-foreground">{num(e.papel)} hojas</p>
      </div>
      <p className="text-right text-sm text-muted-foreground">
        Cuesta <span className="cifra font-semibold text-foreground">{fmtCRC(e.costo)}</span>
      </p>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Alcanza para un buen día. En uno flojo se venderían unas {num(e.bajo)}; el papel que sobre sirve para el próximo.
      </p>
    </div>
  )
}

/** Cuánta gente viene, cuántos compran y cuántas fotos se llevan → cuánto papel llevar. */
export function CamposEstimado({
  id,
  valores,
  onCambio,
  evento,
  costoHoja,
}: {
  /** para que los campos no se repitan entre tarjetas */
  id: string
  valores: ValoresEstimado
  onCambio: (v: ValoresEstimado) => void
  evento: { nombre: string; lugar_id: string; lugar: string }
  costoHoja: number
}) {
  const { pasados, desperdicio } = useHistorial()
  const este = { ...evento, tipo: valores.tipo }
  const sugerencia = sugerir(pasados, este)
  const personas = aNumero(valores.personas)
  const fotosPorComprador = aNumero(valores.porPersona)
  const e = estimar({ personas, exacto: valores.exacto, compranDe10: valores.compran, fotosPorComprador }, sugerencia?.margen ?? null, costoHoja, desperdicio)
  const sinPersonas = personas ? null : estimarSinPersonas(pasados, este, costoHoja, desperdicio)
  const yaUsada = sugerencia && valores.compran === sugerencia.compranDe10 && fotosPorComprador === sugerencia.fotosPorComprador

  return (
    <fieldset data-tour="estimado" className="grid min-w-0 gap-4">
      <legend className="mb-1 text-base font-semibold text-foreground">¿Cuánto papel llevar? (opcional)</legend>
      <div>
        <Etiqueta htmlFor={`${id}-personas`}>¿Cuántos niños o graduados vienen?</Etiqueta>
        <input
          id={`${id}-personas`}
          inputMode="numeric"
          autoComplete="off"
          value={valores.personas}
          onChange={(ev) => onCambio({ ...valores, personas: ev.target.value.replace(/\D/g, "").slice(0, 5) })}
          placeholder="ej. 200. Si no sabés, dejalo vacío"
          className={campoClass}
        />
        {personas && (
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-background p-1">
            {[false, true].map((exacto) => (
              <button
                key={String(exacto)}
                type="button"
                aria-pressed={valores.exacto === exacto}
                onClick={() => onCambio({ ...valores, exacto })}
                className={cn(pildora(valores.exacto === exacto), "min-h-11 px-1")}
              >
                {exacto ? "Es seguro" : "Más o menos"}
              </button>
            ))}
          </div>
        )}
      </div>

      {sinPersonas && (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            {enEventos(sinPersonas.eventos, sinPersonas.base)} se vendieron en promedio {num(sinPersonas.fotos)} fotos. Sin saber cuántos vienen, se calcula con eso:
          </p>
          <Resultado e={sinPersonas} />
        </div>
      )}

      {personas && (
        <>
          {sugerencia && (
            <div className="text-sm text-muted-foreground">
              <p>
                {enEventos(sugerencia.eventos, sugerencia.base)} compraron{" "}
                <b className="font-semibold text-foreground">
                  {sugerencia.compranDe10} de cada 10, {conComa(sugerencia.fotosPorComprador)} fotos cada uno
                </b>
                .{sugerencia.corto && " Ahí se acabó el papel, así que se pudo vender más."}
              </p>
              {!yaUsada && (
                <button
                  type="button"
                  onClick={() => onCambio({ ...valores, compran: sugerencia.compranDe10, porPersona: conComa(sugerencia.fotosPorComprador) })}
                  className="min-h-11 font-semibold text-acento underline underline-offset-4"
                >
                  Usar estos números
                </button>
              )}
            </div>
          )}
          <div>
            <p id={`${id}-compran`} className="mb-1.5 text-sm font-medium text-muted-foreground">
              De cada 10, ¿cuántos se toman foto?
            </p>
            <div role="group" aria-labelledby={`${id}-compran`} className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={valores.compran === n}
                  onClick={() => onCambio({ ...valores, compran: valores.compran === n ? null : n })}
                  className={cn(pildora(valores.compran === n), "cifra min-h-11 border border-border px-0 text-base")}
                >
                  {n}
                </button>
              ))}
            </div>
            {!valores.compran && fotosPorComprador && <p className="mt-1.5 text-sm text-aviso">Sin elegir, se calcula como si todos compraran.</p>}
          </div>
          <div>
            <Etiqueta htmlFor={`${id}-fotos`}>¿Cuántas fotos se lleva cada uno de esos?</Etiqueta>
            <input
              id={`${id}-fotos`}
              inputMode="decimal"
              autoComplete="off"
              value={valores.porPersona}
              onChange={(ev) => onCambio({ ...valores, porPersona: ev.target.value.match(/^\d{0,2}(?:[.,]\d?)?/)?.[0] ?? "" })}
              placeholder="ej. 2 o 1,5"
              className={campoClass}
            />
          </div>
        </>
      )}
      {e && <Resultado e={e} />}
    </fieldset>
  )
}
