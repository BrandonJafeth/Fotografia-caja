import { lazy, Suspense, type ReactNode } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import AppLayout from "@/shared/components/layout/AppLayout"
import LoginPage from "@/features/auth/pages/LoginPage"
import VenderPage from "@/features/ventas/pages/VenderPage"
import { useSesionStore } from "@/features/auth/store/useSesionStore"
import { ProtectedRoute } from "@/shared/components/layout/ProtectedRoute"
import { rutaInicial, type Seccion } from "./permisos"

const MisVentasPage = lazy(() => import("@/features/ventas/pages/MisVentasPage"))
const VentasPage = lazy(() => import("@/features/ventas/pages/VentasPage"))
const CortePage = lazy(() => import("@/features/corte/pages/CortePage"))
const InicioPage = lazy(() => import("@/features/inicio/pages/InicioPage"))
const EventosPage = lazy(() => import("@/features/eventos/pages/EventosPage"))
const GastosPage = lazy(() => import("@/features/gastos/pages/GastosPage"))
const ReportesPage = lazy(() => import("@/features/reports/pages/ReportesPage"))
const AccesosPage = lazy(() => import("@/features/accesos/pages/AccesosPage"))
const LugaresPage = lazy(() => import("@/features/lugares/pages/LugaresPage"))

const Cargando = () => <div className="mx-auto h-64 max-w-3xl animate-pulse rounded-2xl bg-white/60 dark:bg-white/5" />

function Protegida({ seccion, children }: { seccion: Seccion; children: ReactNode }) {
  return (
    <ProtectedRoute seccion={seccion}>
      <Suspense fallback={<Cargando />}>{children}</Suspense>
    </ProtectedRoute>
  )
}

function Inicial() {
  const rol = useSesionStore((s) => s.perfil?.rol)
  return <Navigate to={rol ? rutaInicial(rol) : "/login"} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Inicial />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<Inicial />} />
        <Route path="inicio" element={<Protegida seccion="inicio"><InicioPage /></Protegida>} />
        <Route path="vender" element={<Protegida seccion="vender"><VenderPage /></Protegida>} />
        <Route path="mis-ventas" element={<Protegida seccion="mis-ventas"><MisVentasPage /></Protegida>} />
        <Route path="ventas" element={<Protegida seccion="ventas"><VentasPage /></Protegida>} />
        <Route path="corte" element={<Protegida seccion="corte"><CortePage /></Protegida>} />
        <Route path="eventos" element={<Protegida seccion="eventos"><EventosPage /></Protegida>} />
        <Route path="gastos" element={<Protegida seccion="gastos"><GastosPage /></Protegida>} />
        <Route path="reportes" element={<Protegida seccion="reportes"><ReportesPage /></Protegida>} />
        <Route path="accesos" element={<Protegida seccion="accesos"><AccesosPage /></Protegida>} />
        <Route path="lugares" element={<Protegida seccion="lugares"><LugaresPage /></Protegida>} />
        <Route path="*" element={<Inicial />} />
      </Route>
      <Route path="*" element={<Inicial />} />
    </Routes>
  )
}
