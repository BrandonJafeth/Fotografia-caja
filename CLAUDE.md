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
│   ├── reports/         # reporte_eventos, períodos (día/semana/mes), cuenta por lugar y evento, texto para WhatsApp
│   ├── caja/            # cierre de caja a ciegas del cajero (003)
│   ├── accesos/         # crear-acceso (Edge Function) + desactivar perfiles
│   ├── lugares/         # Lugares, paquetes y precios (super admin)
│   ├── superadmin/      # Resumen (PanelGlobalPage), Encargados, Ver como cada rol, Ayuda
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

- **Base de datos**: no modificar el esquema sin preguntar. El servidor calcula `ventas.total`, `lugar_id` y `cajero_id`; el cliente manda solo `id, turno_id, cantidad, metodo, vendida_en, cobrado`.
- **Ventas, gastos y cortes siempre pasan por el outbox** (`shared/offline`). Nunca insertar ventas directo.
  Subida idempotente: `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`.
- Ventas nunca se borran ni se editan en el sitio (ni en la cola): corregir/anular va por la cola como op `correccion`
  → rpc `corregir_venta` (anula la vieja con motivo y crea la nueva). Si la venta aún no subió, sube primero.
  Requiere `supabase/migrations/002_corregir_ventas_y_vencidos.sql` (la corre el dueño a mano).
- Cierre de caja a ciegas (`features/caja`): el cajero no ve total ni efectivo, solo ventas, fotos y SINPE; al final cuenta el efectivo
  → rpc `cerrar_caja` (una vez por turno; el servidor calcula lo esperado) y `nota_cierre`. Encargado/super admin ven `cierres_caja`
  en Ventas y pueden `reabrir_cierre`. Requiere `supabase/migrations/003_cierre_de_caja.sql` (la corre el dueño a mano).
  Una sola caja por turno (`supabase/migrations/007_caja_cerrada.sql`, la corre el dueño a mano): la cierra quien tiene la plata (cajero, encargado o super admin,
  estos dos en Ventas) y suma las ventas de todos. Cerrada, nadie vende ni corrige como cajero (`cierreDeCaja` en `features/caja/cajaCerrada.ts`) hasta "Volver a abrir la caja".
  Lo vendido antes del cierre que sube tarde sí entra y lo esperado se recalcula. `turno_completo = false` son cierres viejos, de una sola persona.
- Señales de plata (`features/ventas/senales.ts`, `juntarAvisos` del Resumen): cambios que el cajero hizo a sus propias ventas, hojas que faltan,
  muchas malas o menos papel del que dejó el turno anterior. Solo encargado/super admin: el cajero y el impresor nunca las ven. "Descartar" una operación con error, tampoco.
  Bitácora solo-agregar (cajas reabiertas, gastos y papel cambiados) y lo anulado queda anulado: `supabase/migrations/008_bitacora_y_huecos.sql` (la corre el dueño a mano; sin ella no se muestra).
- Precio cobrado sin señal: la venta manda `cobrado`; la base lo respeta solo si fue un precio real del lugar hace poco (`precios_anteriores`), si no usa el vigente.
  Ventas rechazadas: el teléfono las reporta (`shared/offline/rechazadas.ts`) y encargado/super admin las resuelven en `VentasRechazadas` (Resumen, Inicio, Ventas); al resolverse
  se quitan solas del otro teléfono. Requiere `supabase/migrations/009_precio_cobrado_y_rechazadas.sql` (la corre el dueño a mano). Si se vuelve a correr la 008, correr la 009 después.
- Quién vendió: `useNombres` (nombre por id) y `porVendedor`. Super admin de encargado: `lugares.atendido_por` (007), botón "Lo atiendo yo" en Encargados.
- Corte de papel a ciegas del impresor: no ve fotos vendidas, papel esperado ni diferencia (UI por `useRolMenu`, y `estado_corte` le devuelve NULL).
  Requiere `supabase/migrations/004_corte_ciego_impresor.sql` (la corre el dueño a mano).
- Super admin: corrige las veces que haga falta (en una "Corregida" se abre la vigente, `corregibleDeAnulada`), vuelve a poner una anulada y pasa
  un evento a otro lugar (rpc `mover_evento`). Requiere `supabase/migrations/005_seguridad_y_super_admin.sql` (la corre el dueño a mano), que
  también cierra huecos de permisos: en SQL, `mi_rol()` puede dar NULL → usar `coalesce(..., false)` en todo chequeo dentro de un `if`.
- El registro público de Supabase Auth va apagado: los accesos solo los crea `crear-acceso`.
- Crear evento o acceso: el lugar siempre se muestra y se elige en el formulario; nunca usar callado el de la barra de arriba.
- Estimado de papel (`features/eventos/utils/estimado.ts`): personas × compran de cada 10 × fotos por comprador; se recomienda el papel de un buen día
  (percentil 80), no el promedio. Aprende de eventos cerrados (rpc `historial_eventos`; mismo tipo → mismo lugar); si faltó papel, ese evento no baja el promedio.
  Sin historia no inventa. Requiere `supabase/migrations/006_estimado_de_papel.sql` (la corre el dueño a mano; sin ella, no mandar esas columnas: `soloCambios`).
- Precios de un lugar: una sola lista con un solo Guardar (`features/lugares/listaPrecios.ts`); quitar una línea = desactivar el paquete.
- Enviar reporte (`features/reports`): `textoReporte` (mensaje corto) y `pdfReporte` (jsPDF, carga diferida, sirve sin señal). La letra del PDF es Poppins
  con el ₡ agregado (`scripts/generar-fuentes-pdf.py`); solo tiene caracteres latinos: todo texto pasa por `limpiar`.
- Enlaces entre pantallas: `?turno=`/`?evento=` + `&de=reporte|eventos|resumen` (muestra `BotonVolver`). Usar `useTurnosConElegido`/`useEventosConElegido`.
- Accesos se ajustan sin crear otro usuario (`EditarAcceso`): vencimiento (máx. 7 días), nombre, reactivar. PIN perdido = PIN nuevo vía
  Edge Function `crear-acceso` con `{ accion: "nuevo_pin", perfil_id }` (redeploy de la función). Con señal, el vencimiento lo decide el servidor.
- Pensar cada lista para 50 lugares: barra de arriba (`BarraLugares`) en una sola fila y solo con lugares con evento abierto (`useLugaresConEvento`);
  con más de 8 opciones, buscador (`Buscador` + `coincide` de `shared/lib/buscar.ts`; `ElegirLista` ya lo trae). Nunca unir nombres sin tope en un aviso.
  Eventos y turnos recientes = todos los abiertos + los últimos 30 cerrados/turnos.
- Listas de Supabase de más de 1000 filas: usar `traerTodo()` (`shared/lib/traerTodo.ts`); en pantalla, `useDeAPoco` + `VerMas`.
- Cada pantalla: `PageHeader` con `ayuda` (explicación) y botón Recorrido; pasos en `recorrido.ts` por ruta, anclas `data-tour`.
- Acceso vencido con ventas propias sin subir: no se cierra sesión (`cerrarSesionSegura` → `accesoCerrado`), se bloquea vender hasta subirlas.
- Plata: verde = ganancia, naranja = se gastó (papel + gastos, con −), rojo = pérdida, lo vendido sin color. Usar `CuentaCorta`/`resultado`/`fmtMenos`
  (`Cuenta.tsx` y `dinero.ts` en `shared/components/app`); nunca mostrar gastos sin el papel al lado de la ganancia, porque la resta no da.
- Teléfono: `BarraInferior` (4 pantallas fijas por rol, `barraDe` en `permisos.ts`, + Más = `MenuMas`, hoja desde abajo con lo que no está en la barra). Cajero e impresor no la tienen.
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

Todo con prefijo `fotografia-caja-*`: `-sesion` (zustand), `-auth` (Supabase), `-tema`, `-letra` (letra grande; por defecto en super admin), IndexedDB `fotografia-caja-outbox` y `fotografia-caja-cache`.

## UI

Tailwind v4 (`@tailwindcss/vite`), shadcn/ui en `shared/components/ui`, helpers en `shared/components/app` (Panel, Pagina, estilos).
Neutro gris/blanco, Poppins, WCAG AA (ver `DESIGN.md`): usar tokens (`bg-card`, `text-acento`, `text-exito`, `text-aviso`, `text-destructive`, `btn-primario`), nunca hex sueltos. Títulos `.titular`, montos `.cifra`. Mobile-first, oscuro por defecto.
Diálogos: usar `DialogContent` sin fijarle alto (la base ya lo limita a lo visible, también con teclado: `ajustar-teclado.tsx`). Campos lado a lado: `items-end` y mismo alto.
Toasts con `sileo`. Alias `@` → `src/`.

## Deploy (Cloudflare Pages)

Build `npm run build`, salida `dist`, Node 22 (`.node-version`). Sin `404.html` → Pages sirve `index.html` en rutas (SPA).
`public/_headers`: sin caché para `sw.js`/`index.html`/manifest, CSP (`connect-src` solo self + `*.supabase.co`), noindex.
Si se agrega un servicio externo (fetch, imágenes, fuentes), sumarlo al CSP o se bloquea. `main.tsx` muestra aviso si faltan variables `VITE_*`.
`vercel.json` queda solo como alternativa.

## Env

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ACCESO_DOMINIO` (correo interno `usuario@dominio`).
