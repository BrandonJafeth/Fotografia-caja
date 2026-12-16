import { QueryClient } from "@tanstack/react-query"
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister"
import { createStore, del, get, set } from "idb-keyval"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 5, // 5 min
      gcTime: 1000 * 60 * 60 * 24 * 7, // 7 días: se conserva para usar sin señal
      refetchOnWindowFocus: false,
      // sin señal: mostrar lo que hay en caché en vez de quedarse "cargando"
      networkMode: "offlineFirst",
    },
    mutations: {
      networkMode: "offlineFirst",
    },
  },
})

// Caché de React Query en IndexedDB (paquetes, lugar, turnos abiertos, perfil...)
const cacheStore = createStore("fotografia-caja-cache", "keyval")

export const queryPersister = createAsyncStoragePersister({
  key: "fotografia-caja-query-cache",
  storage: {
    getItem: async (k) => (await get<string>(k, cacheStore)) ?? null,
    setItem: (k, v: string) => set(k, v, cacheStore),
    removeItem: (k) => del(k, cacheStore),
  },
  throttleTime: 1000,
})

export const CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7
