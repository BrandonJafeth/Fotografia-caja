import { useNavigate } from "react-router-dom"
import { Eye } from "lucide-react"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { menuDe, ROLES_VISTA, rutaInicial, SECCIONES, type RolVista } from "@/app/router/permisos"
import { Pagina, PageHeader } from "@/shared/components/app/Panel"
import { botonPrimario, panelClass } from "@/shared/components/app/estilos"
import { ICONOS, NOMBRE_ROL } from "@/shared/components/layout/menu"
import { cn } from "@/shared/utils"

const QUE_HACE: Record<RolVista, { resumen: string; vence: string }> = {
  cajero: {
    resumen: "Cobra en la fila: elige paquete, efectivo o SINPE y registra. Ve solo sus ventas del día.",
    vence: "Vence (16 h por defecto, máximo 7 días).",
  },
  impresor: {
    resumen: "Hace el corte de papel a ciegas: anota papel inicial, hojas dañadas y papel final, sin ver cuántas fotos se vendieron ni si cuadra.",
    vence: "Vence (16 h por defecto, máximo 7 días).",
  },
  encargado: {
    resumen: "Maneja su lugar: abre eventos y turnos, vende, anula, registra gastos, crea accesos y manda el reporte.",
    vence: "No vence. Se desactiva a mano.",
  },
}

export default function VistaRolesPage() {
  const navigate = useNavigate()
  const setVistaComo = useSesionStore((s) => s.setVistaComo)

  const verComo = (rol: RolVista) => {
    setVistaComo(rol)
    navigate(rutaInicial(rol))
  }

  return (
    <Pagina>
      <PageHeader
        titulo="Ver como cada rol"
        ayuda="Mirá la app tal como la ve un encargado, un cajero o un impresor, para saber qué les aparece. No cambia nada: volvés cuando quieras desde la barra de arriba."
      />

      {ROLES_VISTA.map((rol) => {
        const secciones = menuDe(rol)
        return (
          <section key={rol} aria-label={NOMBRE_ROL[rol]} data-tour="rol" className={cn(panelClass, "p-5")}>
            <h2 className="titular text-2xl text-foreground">{NOMBRE_ROL[rol]}</h2>
            <p className="mt-1 max-w-prose text-sm text-foreground/85">{QUE_HACE[rol].resumen}</p>
            <p className="mt-1 text-xs text-muted-foreground">{QUE_HACE[rol].vence}</p>

            <p className="mt-4 text-xs font-medium text-muted-foreground">Su menú</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {secciones.map((s) => {
                const Icono = ICONOS[s]
                return (
                  <li key={s} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-foreground/85">
                    <Icono className="size-3.5 text-acento" />
                    {SECCIONES[s].titulo}
                  </li>
                )
              })}
            </ul>

            <button type="button" onClick={() => verComo(rol)} className={cn(botonPrimario, "mt-5 w-full sm:w-auto")}>
              <Eye className="size-4" /> Ver como {NOMBRE_ROL[rol].toLowerCase()}
            </button>
          </section>
        )
      })}

      <p className="text-xs text-muted-foreground">
        Es una vista previa: seguís siendo super admin. Lo que vendas o cambies en esta vista queda a tu nombre, con tus datos reales.
      </p>
    </Pagina>
  )
}
