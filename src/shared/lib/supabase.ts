import { createClient, type SupportedStorage } from "@supabase/supabase-js"
import { Capacitor } from "@capacitor/core"
import { Preferences } from "@capacitor/preferences"
import type { Database } from "@/shared/types/database.types"

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY")
}

export const AUTH_STORAGE_KEY = "fotografia-caja-auth"

// Nativo (Capacitor): Preferences. Web/PWA: localStorage.
const capacitorStorage: SupportedStorage = {
  getItem: async (key) => (await Preferences.get({ key })).value,
  setItem: async (key, value) => {
    await Preferences.set({ key, value })
  },
  removeItem: async (key) => {
    await Preferences.remove({ key })
  },
}

// supabase-js no borra la sesión cuando el refresh falla por red
// (AuthRetryableFetchError): la conserva y reintenta. Al volver la señal
// el SyncManager llama startAutoRefresh()/getSession() para renovarla.
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: AUTH_STORAGE_KEY,
    storage: Capacitor.isNativePlatform() ? capacitorStorage : window.localStorage,
  },
})
