# CLAUDE.md

Guía para Claude Code en este repo: **Fotografía Caja** (Photographic Chaguí), venta de fotos impresas en eventos.
Web + PWA para iPhone y Android, offline-first. No hay build nativo de iOS (no hay Mac).

## Commands

PowerShell — `&&` no funciona, usar `;`:

```powershell
npm run dev
npm run lint
npm run test      # vitest run
npm run build     # tsc -b + vite build + service worker
npm run preview   # servir dist (probar PWA / modo avión)
```

Android (opcional): `npm run build; npx cap sync android; npx cap run android`.

## Architecture

```
src/
├── app/router/          # AppRoutes, permisos.ts (roles → secciones, rutaInicial, resolverAcceso)
├── features/
│   ├── auth/            # LoginPage (usuario + PIN), useSesionStore (perfil, lugar, turno elegido, método)
│   ├── precios/         # calcularPrecio() = misma lógica que precio_fotos() en SQL
│   ├── ventas/          # Vender, Mis ventas, Ventas (anular), OperacionesConError
│   ├── corte/           # Corte de papel (estado_corte / registrar_corte)
│   ├── eventos/         # Eventos y turnos
│   ├── gastos/
│   ├── reports/         # reporte_eventos + gráficos + texto para WhatsApp
│   ├── accesos/         # crear-acceso (Edge Function) + desactivar perfiles
│   ├── lugares/         # Lugares, paquetes y precios (super admin)
│   ├── superadmin/      # Panel global, Encargados, Ver como cada rol, Cómo entrar
│   └── inicio/
├── shared/
│   ├── offline/         # outbox.ts (cola pura), outboxApp.ts (IndexedDB + store UI), sync.ts, clasificarError.ts
│   ├── lib/             # supabase.ts, queryClient.ts (persister IndexedDB), formato.ts
│   ├── components/      # layout/ (AppLayout, AppSidebar, ProtectedRoute), SyncManager, VigilanteSesion, EstadoSync, pwa/
│   └── types/           # database.types.ts
supabase/
├── migrations/001_esquema_fotografia.sql   # NO cambiar sin preguntar al dueño
└── functions/crear-acceso/index.ts
```

## Reglas importantes

- **Base de datos**: no modificar el esquema sin preguntar. El servidor calcula `ventas.total`, `lugar_id` y `cajero_id`; el cliente manda solo `id, turno_id, cantidad, metodo, vendida_en`.
- **Ventas, gastos y cortes siempre pasan por el outbox** (`shared/offline`). Nunca insertar ventas directo.
  Subida idempotente: `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`.
- Ventas nunca se borran ni se editan en el sitio (ni en la cola): corregir/anular va por la cola como op `correccion`
  → rpc `corregir_venta` (anula la vieja con motivo y crea la nueva). Si la venta aún no subió, sube primero.
  Requiere `supabase/migrations/002_corregir_ventas_y_vencidos.sql` (la corre el dueño a mano).
- Acceso vencido con ventas propias sin subir: no se cierra sesión (`cerrarSesionSegura` → `accesoCerrado`), se bloquea vender hasta subirlas.
- Menú: `enMenu` en `permisos.ts` deja corto el menú del super admin; lo demás se abre desde el Resumen.
  Recorrido guiado (driver.js, carga diferida) en `shared/components/recorrido`, pasos por `data-tour`.
- `calcularPrecio()` debe dar lo mismo que `precio_fotos()` en SQL. Si cambia una, cambiar la otra y los tests.
- Permisos: agregar secciones en `app/router/permisos.ts` (el menú y el guard salen de ahí) y su test.
- Supabase-js no borra la sesión cuando el refresh falla por red; no forzar logout por errores de red.
- No se cierra sesión con operaciones pendientes en la cola.

## Data layer

Service → Hook → Component. Query keys con factories (`ventaKeys`, `turnoKeys`, `lugarKeys`...).
React Query: stale 5 min, gc 7 días, `networkMode: offlineFirst`, caché persistido en IndexedDB.

## Storage keys

Todo con prefijo `fotografia-caja-*`: `-sesion` (zustand), `-auth` (Supabase), `-tema`, IndexedDB `fotografia-caja-outbox` y `fotografia-caja-cache`.

## UI

Tailwind v4 (`@tailwindcss/vite`), shadcn/ui en `shared/components/ui`, helpers en `shared/components/app` (Panel, Pagina, estilos).
Neutro gris/blanco, Poppins, WCAG AA (ver `DESIGN.md`): usar tokens (`bg-card`, `text-acento`, `text-exito`, `text-aviso`, `text-destructive`, `btn-primario`), nunca hex sueltos. Títulos `.titular`, montos `.cifra`. Mobile-first, oscuro por defecto.
Toasts con `sileo`. Alias `@` → `src/`.

## Env

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ACCESO_DOMINIO` (correo interno `usuario@dominio`).
