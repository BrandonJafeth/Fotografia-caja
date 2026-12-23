-- =====================================================================
-- 006 · Estimado de papel por evento
-- PROPUESTA: correr a mano en el SQL Editor de Supabase (después de 001 a 005).
-- Solo agrega columnas opcionales a eventos y una función de lectura.
-- No borra ni cambia datos. Se puede correr más de una vez: si ya corriste
-- una versión anterior de este archivo, corré esta igual.
--
-- Antes del evento:
--   tipo                graduacion, bautizo, boda… (lista en la app)
--   personas            cuántos niños, graduados… se esperan
--   personas_exacto     true = dato seguro; false = más o menos
--   compran_de_10       de cada 10 personas, cuántas se toman foto
--   fotos_por_persona   cuántas fotos se lleva cada una de las que compran
-- Al cerrarlo (de esto aprende el estimado):
--   personas_reales     cuántas llegaron
--   papel_agotado       true = faltó papel, se pudo vender más
--
-- Los permisos no cambian: los edita quien ya puede editar el evento
-- (super admin, y el encargado solo en su lugar).
-- =====================================================================
alter table public.eventos
  add column if not exists personas int check (personas between 1 and 99999),
  add column if not exists fotos_por_persona numeric(3, 1) check (fotos_por_persona > 0),
  add column if not exists tipo text check (length(tipo) between 1 and 30),
  add column if not exists personas_exacto boolean not null default false,
  add column if not exists compran_de_10 smallint check (compran_de_10 between 1 and 10),
  add column if not exists personas_reales int check (personas_reales between 1 and 99999),
  add column if not exists papel_agotado boolean;

-- Los últimos eventos cerrados con lo que de verdad pasó.
-- "security invoker": cada quien ve solo lo que sus permisos ya le dejan ver.
create or replace function public.historial_eventos(p_limite int default 200)
returns table (id uuid, lugar_id uuid, lugar text, nombre text, tipo text,
               personas int, fotos int, ventas int, papel_sucio int, papel_agotado boolean)
language sql stable security invoker set search_path = public as $$
  with e as (
    select * from eventos where cerrado
    order by fecha desc, creado_en desc
    limit greatest(0, least(coalesce(p_limite, 200), 500)))
  select e.id, e.lugar_id, l.nombre, e.nombre, e.tipo,
         coalesce(e.personas_reales, e.personas),
         coalesce(v.fotos, 0)::int, coalesce(v.ventas, 0)::int, coalesce(s.sucio, 0)::int,
         coalesce(e.papel_agotado, false)
  from e
  join lugares l on l.id = e.lugar_id
  left join lateral (
    select sum(x.cantidad) fotos, count(*) ventas
    from ventas x join turnos t on t.id = x.turno_id
    where t.evento_id = e.id and not x.anulada) v on true
  left join lateral (
    select sum(t.papel_sucio) sucio from turnos t where t.evento_id = e.id) s on true
  order by e.fecha desc, e.creado_en desc
$$;

revoke all on function public.historial_eventos(int) from public, anon;
grant execute on function public.historial_eventos(int) to authenticated;

-- que la API vea lo nuevo de una vez
notify pgrst, 'reload schema';
