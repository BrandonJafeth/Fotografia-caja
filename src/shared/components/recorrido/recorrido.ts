/**
 * Recorrido guiado por pantalla (driver.js, se carga solo cuando se usa).
 * Los pasos apuntan a elementos con data-tour="…"; los que no están visibles se saltan.
 */
import { sileo } from "sileo"

type Lado = "top" | "bottom" | "left" | "right"
interface Paso {
  /** uno o varios data-tour; se usa el primero que esté visible */
  en: string | string[]
  titulo: string
  texto: string
  lado?: Lado
}

const MENU: Paso = {
  en: ["menu", "abrir-menu"],
  titulo: "El menú",
  texto: "Acá están todas las pantallas. En el teléfono se abre con este botón.",
  lado: "right",
}
const BARRA: Paso = {
  en: "barra",
  titulo: "Lo que más se usa",
  texto: "Siempre abajo y en el mismo lugar: un toque y ya estás ahí. En Más están las demás pantallas.",
  lado: "top",
}
const CUENTA: Paso = {
  en: "cuenta",
  titulo: "Tu cuenta",
  texto: "Acá cerrás sesión. El botón Recorrido de cada pantalla repite esta guía cuando quieras.",
  lado: "bottom",
}
const PENDIENTES: Paso = {
  en: "pendientes",
  titulo: "Ventas por subir",
  texto: "Este número son ventas guardadas en el teléfono que todavía no suben. Se suben solas cuando vuelve la señal.",
  lado: "bottom",
}

const EXPLICACION: Paso = {
  en: "explicacion",
  titulo: "Para qué sirve esta pantalla",
  texto: "Siempre arriba, en pocas palabras. Tocá “Entendido, ocultar” cuando ya la sepás; vuelve con el botón Recorrido.",
  lado: "bottom",
}
const LUGAR: Paso = {
  en: "lugar",
  titulo: "¿Qué lugar?",
  texto: "Acá dice qué lugar estás viendo. Tocá para cambiarlo: salen los que tienen evento abierto y podés buscar cualquier otro por el nombre. “Todos” junta todo.",
  lado: "bottom",
}
const TURNO: Paso = {
  en: "elegir-turno",
  titulo: "Elegí el turno",
  texto: "Los abiertos salen primero. Tocá uno para ver lo de ese turno.",
  lado: "bottom",
}

const PASOS: Record<string, Paso[]> = {
  "/app/panel": [
    { en: "total-hoy", titulo: "Lo vendido hoy", texto: "Efectivo, SINPE y el total. Se actualiza solo cada minuto.", lado: "bottom" },
    { en: "este-mes", titulo: "Cómo va el mes", texto: "Lo vendido, menos lo que se gastó, es la ganancia. Verde es ganancia; naranja, gasto. Tocalo para ver el reporte completo.", lado: "bottom" },
    { en: "revisar", titulo: "Para revisar", texto: "Si faltó plata en una caja, algo se quedó abierto o falta un encargado, aparece acá.", lado: "bottom" },
    { en: "tareas", titulo: "¿Qué querés hacer?", texto: "Cada línea te lleva directo a esa tarea. No hace falta buscar en el menú.", lado: "top" },
    { en: "lugares", titulo: "Tus lugares", texto: "Los que tienen evento abierto. Tocá uno para ver y trabajar solo con ese.", lado: "top" },
    LUGAR,
    BARRA,
    MENU,
    PENDIENTES,
    CUENTA,
  ],
  "/app/inicio": [
    EXPLICACION,
    { en: "eventos-hoy", titulo: "Turnos abiertos", texto: "Lo que se está vendiendo ahora: monto, fotos y papel que queda.", lado: "bottom" },
    { en: "atajos", titulo: "Atajos", texto: "Lo que más se hace: vender, ver ventas, corte de papel, gastos.", lado: "top" },
    PENDIENTES,
    BARRA,
    MENU,
  ],
  "/app/mis-ventas": [
    EXPLICACION,
    { en: "totales", titulo: "Lo de hoy", texto: "Cuántas ventas y fotos llevás, y lo cobrado por SINPE (esa plata ya está en la cuenta).", lado: "bottom" },
    { en: "cerrar-caja", titulo: "Cerrar la caja", texto: "Lo hace una sola persona: la que tiene la plata. Cuenta todo el efectivo del turno y la app dice si cuadra. Cerrala de última: después ya nadie vende en ese turno.", lado: "top" },
    { en: "lista-ventas", titulo: "Cada venta", texto: "Si una está mal, tocá Corregir. Nada se borra: la vieja queda anulada con el motivo.", lado: "top" },
    PENDIENTES,
  ],
  "/app/ventas": [
    EXPLICACION,
    TURNO,
    { en: "totales", titulo: "Totales del turno", texto: "Ventas, fotos y plata del turno elegido. Las anuladas no cuentan.", lado: "bottom" },
    { en: "revisar-turno", titulo: "Para revisar", texto: "Cosas que conviene preguntar: ventas que el cajero cambió, hojas que faltan o muchas hojas malas.", lado: "top" },
    { en: "cerrar-caja", titulo: "Cerrar la caja", texto: "Si vos tenés la plata, contá todo el efectivo del turno y cerrala aquí. Se hace una vez por turno.", lado: "top" },
    { en: "cierres-caja", titulo: "Cierre de caja", texto: "Quién cerró, cuánto efectivo entregó y si cuadró. Si falta vender o contó mal: “Volver a abrir la caja”.", lado: "top" },
    { en: "quien-vendio", titulo: "Quién vendió", texto: "Cuánto vendió cada persona en este turno.", lado: "top" },
    { en: "lista-ventas", titulo: "Corregir o anular", texto: "Corregir cambia fotos o forma de pago. Anular pide un motivo. El super admin puede corregir otra vez una ya corregida.", lado: "top" },
    LUGAR,
  ],
  "/app/corte": [
    EXPLICACION,
    TURNO,
    { en: "papel", titulo: "Contá el papel", texto: "Hojas con que empezó, hojas que salieron mal y hojas que quedan al final.", lado: "bottom" },
    { en: "cuenta-papel", titulo: "¿Cuadra?", texto: "La app compara con las fotos vendidas y te dice si sobra o falta papel.", lado: "top" },
    { en: "corte-ciego", titulo: "Contá a ciegas", texto: "Anotá solo lo que ves. Si el papel cuadra con lo vendido lo revisa el encargado.", lado: "top" },
    { en: "guardar-corte", titulo: "Guardar o cerrar", texto: "Guardar deja el turno abierto. Cerrar turno termina las ventas de ese turno.", lado: "top" },
  ],
  "/app/eventos": [
    EXPLICACION,
    { en: "nuevo-evento", titulo: "Nuevo evento", texto: "Primero elegís el lugar; después el día y el turno (mañana, tarde…). El botón final dice en qué lugar se crea.", lado: "bottom" },
    { en: "estimado", titulo: "¿Cuánto papel llevar?", texto: "Poné más o menos cuánta gente viene y cuántos compran. La app calcula las hojas para un buen día y, con los eventos pasados, te sugiere los números.", lado: "top" },
    { en: "filtro-eventos", titulo: "Abiertos y cerrados", texto: "Los cerrados quedan guardados acá por si hay que revisarlos o reabrirlos.", lado: "bottom" },
    { en: "evento", titulo: "Cada evento", texto: "Ves lo vendido, los gastos y la ganancia. Tocá un turno para ver sus ventas. En Editar cambiás nombre o fecha, y el super admin puede pasarlo a otro lugar.", lado: "top" },
    LUGAR,
  ],
  "/app/gastos": [
    EXPLICACION,
    { en: "elegir-evento", titulo: "¿De qué evento?", texto: "Cada gasto va con su evento para saber cuánto se ganó en cada uno.", lado: "bottom" },
    { en: "form-gasto", titulo: "Anotar el gasto", texto: "Elegí el tipo. Si son ayudantes, poné cuántos y cuánto a cada uno; la app saca el total.", lado: "top" },
    { en: "lista-gastos", titulo: "Lo anotado", texto: "Todos los gastos del evento, con su total.", lado: "top" },
  ],
  "/app/reportes": [
    EXPLICACION,
    { en: "periodo", titulo: "¿De qué fechas?", texto: "Hoy, la semana, el mes o las fechas que quieras.", lado: "bottom" },
    { en: "por-lugar", titulo: "Lugar por lugar", texto: "Tocá uno para entrar y ver solo ese lugar.", lado: "top" },
    { en: "por-evento", titulo: "Evento por evento", texto: "Tocá uno para ver sus ventas, corte de papel y gastos, y entrar a cada pantalla.", lado: "top" },
    { en: "enviar-reporte", titulo: "Mandar el reporte", texto: "En PDF, con todo el detalle, o como mensaje corto por WhatsApp.", lado: "top" },
    LUGAR,
  ],
  "/app/accesos": [
    EXPLICACION,
    { en: "form-acceso", titulo: "Dar acceso", texto: "Nombre, trabajo y lugar. La app crea el usuario y un PIN que se ve una sola vez: mandalo por WhatsApp desde ahí.", lado: "bottom" },
    { en: "lista-accesos", titulo: "Quién tiene acceso", texto: "Con cuándo vence cada uno. Los vencidos quedan aparte, abajo. Desactivar le quita la entrada de inmediato.", lado: "top" },
  ],
  "/app/encargados": [
    EXPLICACION,
    { en: "encargado-lugar", titulo: "Encargados por lugar", texto: "Cada lugar con sus encargados. Agregá uno, desactivá al que ya no trabaje, o tocá “Lo atiendo yo” si te toca a vos.", lado: "bottom" },
  ],
  "/app/lugares": [
    EXPLICACION,
    { en: "lista-lugares", titulo: "Tus lugares", texto: "Cada tarjeta muestra su lista de precios. Tocá una para cambiarla.", lado: "bottom" },
    { en: "paquetes", titulo: "Lista de precios", texto: "Una línea por cada cantidad de fotos. La X quita una línea; abajo se agrega otra. Al final hay un solo botón para guardar todo.", lado: "bottom" },
    { en: "probar-precio", titulo: "Probá el precio", texto: "Escribí cuántas fotos y ves cuánto cobraría la caja, aun antes de guardar.", lado: "top" },
  ],
  "/app/vista-roles": [
    EXPLICACION,
    { en: "rol", titulo: "Elegí un rol", texto: "Entrás a la app tal como la ve esa persona. Volvés con la barra de arriba.", lado: "bottom" },
  ],
  "/app/ayuda": [
    EXPLICACION,
    { en: "bloque-ayuda", titulo: "Paso a paso", texto: "Cómo se trabaja un evento de principio a fin, cómo entra cada quien y cómo instalar la app.", lado: "bottom" },
    MENU,
  ],
  "/app/vender": [
    { en: "explicacion", titulo: "Cómo se vende", texto: "Tres toques: cuántas fotos, cómo pagó y Registrar.", lado: "bottom" },
    { en: "turno", titulo: "El turno", texto: "Las ventas se anotan en este turno. Si hay varios abiertos, “Cambiar” elige otro.", lado: "bottom" },
    { en: "paquetes", titulo: "¿Cuántas fotos?", texto: "Tocá el paquete. El precio ya viene calculado.", lado: "bottom" },
    { en: "cantidad", titulo: "Otra cantidad", texto: "Con − y + o escribiendo el número, para cantidades que no son paquete.", lado: "top" },
    { en: "metodo", titulo: "¿Cómo pagó?", texto: "Efectivo o SINPE. Se queda elegido para la próxima venta.", lado: "top" },
    { en: "registrar", titulo: "Registrar", texto: "Guarda la venta aunque no haya señal. Cuando vuelve, se sube sola.", lado: "top" },
    { en: "ultima-venta", titulo: "¿Te equivocaste?", texto: "Tocá Corregir para cambiar las fotos o la forma de pago, o para anularla con un motivo.", lado: "top" },
    PENDIENTES,
    MENU,
  ],
}

const visible = (sel: string) => {
  const el = document.querySelector<HTMLElement>(`[data-tour="${sel}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

const CLAVE = "fotografia-caja-recorridos"

function vistos(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as string[]
  } catch {
    return []
  }
}

/** Abre el recorrido de la ruta. `aPedido` = lo pidió el usuario (avisa si no hay). */
export async function iniciarRecorrido(ruta: string, aPedido = false) {
  const pasos = (PASOS[ruta] ?? [MENU, CUENTA])
    .map((p) => {
      const el = (Array.isArray(p.en) ? p.en : [p.en]).map(visible).find(Boolean)
      return el ? { p, el } : null
    })
    .filter((x) => x !== null)

  if (pasos.length === 0) {
    if (aPedido) sileo.info({ title: "Esta pantalla no tiene recorrido" })
    return
  }

  const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")])
  const d = driver({
    showProgress: true,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Atrás",
    doneBtnText: "Listo",
    popoverClass: "recorrido",
    stagePadding: 6,
    stageRadius: 14,
    smoothScroll: true,
    steps: pasos.map(({ p, el }) => ({
      element: el,
      popover: { title: p.titulo, description: p.texto, side: p.lado, align: "start" as const },
    })),
  })
  d.drive()
}

/** La primera vez que alguien abre esta pantalla, arranca solo (una vez por usuario). */
export function recorridoPrimeraVez(ruta: string, usuarioId: string) {
  const clave = `${usuarioId}:${ruta}`
  const lista = vistos()
  if (lista.includes(clave) || !PASOS[ruta]) return
  localStorage.setItem(CLAVE, JSON.stringify([...lista, clave]))
  void iniciarRecorrido(ruta)
}
