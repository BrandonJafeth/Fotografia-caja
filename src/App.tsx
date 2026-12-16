import "./App.css"
import { BrowserRouter } from "react-router-dom"
import { ThemedToaster } from "@/shared/components/ui/themed-toaster"
import { HardwareBackButton } from "@/shared/components/HardwareBackButton"
import { SyncManager } from "@/shared/components/SyncManager"
import { AppRoutes } from "@/app/router/AppRoutes"

function App() {
  return (
    <BrowserRouter>
      <HardwareBackButton />
      <ThemedToaster />
      <SyncManager />
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
