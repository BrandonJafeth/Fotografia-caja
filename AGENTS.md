# AGENTS.md — Fotografía Caja

App de Photographic Chaguí para vender fotos impresas en eventos. React 19 + Vite + TypeScript + Supabase,
PWA offline-first para iPhone, Android y navegador. La guía detallada para agentes está en `CLAUDE.md`; esto es el resumen.

## Antes de entregar

```bash
npm run lint
npm run test
npm run build
```

Las tres tienen que pasar.

## Reglas

1. **No tocar el esquema** (`supabase/migrations/001_esquema_fotografia.sql`) sin aprobación del dueño.
2. **Sin señal primero**: ventas, gastos y cortes se registran en la cola (`src/shared/offline`) y se suben después.
   Nunca insertar ventas directo con Supabase.
3. **Precios**: `calcularPrecio()` (cliente) y `precio_fotos()` (SQL) tienen que dar lo mismo; hay tests.
4. **Roles**: `src/app/router/permisos.ts` es la única fuente de qué ve cada rol (menú y guard de rutas).
5. **Feature-based**: cada feature agrupa lo suyo y crea solo las carpetas que usa: `services/` (Supabase), `hooks/` (React Query), `pages/`, `components/`.
6. **UI**: mobile-first, botones grandes, sin diálogos en el flujo de venta. Textos en español de Costa Rica (vos).
7. No subir `.env` al repo.

## Roles

`cajero` (Vender, Mis ventas) · `impresor` (Corte) · `encargado` (todo su lugar menos precios) · `super_admin` (todo, todos los lugares; además Resumen, Encargados, Ver como cada rol y Ayuda).
