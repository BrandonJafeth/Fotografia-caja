# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Cajero** (temporal, de 1 día a 7 días): cobra fotos impresas en la fila de un evento. Toca rápido, con una mano, de pie, con gente esperando. Puede no tener señal.
- **Impresor** (temporal): imprime las fotos y al final del turno cuenta el papel (inicial, sucio, final) para cuadrar contra lo vendido.
- **Encargado** (de un lugar): abre eventos y turnos, anula ventas, registra gastos, crea accesos de cajero e impresor, manda el reporte del día.
- **Super admin** (el dueño, Photographic Chaguí): ve todos los lugares a la vez, define lugares, paquetes y precios, crea encargados, revisa reportes.

## Product Purpose

Caja para vender fotos impresas en eventos (graduaciones, bautizos, etc.) y cuadrar dinero y papel por turno. Éxito: ninguna venta perdida aunque no haya señal, el papel cuadra, y el dueño ve la ganancia real de cada evento sin hojas de cálculo.

## Positioning

Herramienta interna de Photographic Chaguí, hecha para su forma de trabajar: paquetes de fotos por lugar, corte de papel por turno, accesos temporales con usuario + PIN, y funcionamiento completo sin señal.

## Operating Context

- Eventos en salones, colegios e iglesias de Costa Rica; señal mala o nula durante el evento.
- Teléfonos propios de cada persona: **iPhone y Android** (no todos tienen Apple). Se usa como PWA instalada desde Safari o Chrome; no hay app nativa de iOS.
- Ambientes con poca luz o mucha luz de salón; el cajero mira la pantalla de reojo mientras atiende.
- Pagos en efectivo o SINPE Móvil. Montos en colones enteros.
- El reporte se comparte por WhatsApp.

## Capabilities and Constraints

- Supabase (proyecto `ngncfoxovnqmltktfpgd`), esquema en `supabase/migrations/001_esquema_fotografia.sql`; no se cambia sin aprobación del dueño.
- Accesos con usuario + PIN de 6 dígitos creados por la Edge Function `crear-acceso`; cajero/impresor vencen (16 h por defecto, máx. 7 días). El flujo de "Cajero del día" de la referencia (PIN de 4 dígitos, vence a las 11:59 p.m., pago como gasto) **no** se adopta; solo su estilo.
- Ventas, gastos y cortes pasan por una cola local (IndexedDB) y se suben después.
- Super admin necesita: panel global de todos los lugares, página de encargados, previsualizar lo que ve cada rol, e instrucciones de cómo crear y entrar con su cuenta.
- Cajero no ve ganancias, gastos ni otros lugares.

## Brand Commitments

- Nombre de la app: **Fotografía Caja**. Marca: **Photographic Chaguí** ("PhotographicChagui — Fotografía Profesional").
- Logo oficial: ilustración de fotógrafo con cámara dentro de un aro dorado, letras doradas con obturador en la "O", sobre negro (entregado por el dueño).
- Sitio de marca: https://photographicchagui.com/ (código en `C:\Freelance\chagui-photography`). El dueño pidió que la app se adapte a ese estilo y al logo.
- El dueño rechazó el login anterior por verse genérico ("se ve muy IA").
- Voz: español de Costa Rica, voseo ("Tocá", "Pedile").

## Evidence on Hand

- Logo en alta resolución (PNG, fondo negro) entregado en la conversación.
- No hay fotos de eventos ni testimonios en el repo; no inventarlos.

## Product Principles

1. Una venta = un toque. Nada se interpone entre el cajero y "Registrar venta".
2. Nunca perder una venta: sin señal se guarda, se sube sola y no se duplica.
3. Cada rol ve solo lo que le toca; el dueño lo ve todo.
4. Los números se leen de un vistazo: total, fotos y papel primero.
5. Se siente de Photographic Chaguí, no de una plantilla.

## Accessibility & Inclusion

Legible en exteriores y salones oscuros (contraste AA mínimo en números y botones), objetivos táctiles grandes (≥ 48 px) para uso de pie y con una mano, funciona igual en Safari iOS y Chrome Android.
