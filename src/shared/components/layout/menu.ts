import {
  Banknote,
  BookOpen,
  Eye,
  Gauge,
  UserCog,
  CalendarDays,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Printer,
  ReceiptText,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import type { Seccion } from "@/app/router/permisos"

export const ICONOS: Record<Seccion, LucideIcon> = {
  inicio: LayoutDashboard,
  vender: Banknote,
  "mis-ventas": ReceiptText,
  ventas: ListChecks,
  corte: Printer,
  eventos: CalendarDays,
  gastos: Wallet,
  reportes: TrendingUp,
  accesos: KeyRound,
  lugares: MapPin,
  panel: Gauge,
  encargados: UserCog,
  "vista-roles": Eye,
  ayuda: BookOpen,
}

export const NOMBRE_ROL = {
  super_admin: "Super admin",
  encargado: "Encargado",
  cajero: "Cajero",
  impresor: "Impresor",
} as const
