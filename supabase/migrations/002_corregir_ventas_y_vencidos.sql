-- =====================================================================
-- 002 · Corregir ventas y subir ventas hechas antes de vencer el acceso
-- PROPUESTA: correr a mano en el SQL Editor de Supabase. No cambia tablas.
-- Se puede correr más de una vez.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Ventas hechas sin señal antes de que venciera el acceso
--
-- Antes: ventas_crear pedía mi_rol(), que da null apenas vence expira_en.
-- Si el cajero vendió sin señal a las 9:50 y su acceso vencía a las 10:00,
-- al volver la señal a las 10:30 el servidor rechazaba esas ventas.
--
-- Ahora: se acepta la venta si se hizo ANTES de expira_en (con 7 días para
-- subirla). El perfil tiene que seguir activo: desactivar sigue cortando todo.
-- ---------------------------------------------------------------------
create or replace function public.puede_subir_venta(p_lugar uuid, p_vendida_en timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid()
      and p.activo
      and p.rol in ('super_admin', 'encargado', 'cajero')
      and (p.rol = 'super_admin' or p.lugar_id = p_lugar)
      and (p.expira_en is null
           or (p_vendida_en <= p.expira_en and now() <= p.expira_en + interval '7 days'))
  )
$$;

grant execute on function public.puede_subir_venta(uuid, timestamptz) to authenticated;

-- lugar_id y vendida_en ya vienen arreglados por el trigger venta_preparar
-- (los WITH CHECK se evalúan después de los BEFORE triggers).
drop policy if exists ventas_crear on public.ventas;
create policy ventas_crear on public.ventas for insert to authenticated
  with check (cajero_id = auth.uid() and public.puede_subir_venta(lugar_id, vendida_en));

-- ---------------------------------------------------------------------
-- 2) Corregir una venta ya subida
--
-- Anula la venta vieja (queda el motivo con lo que decía antes) y crea la
-- correcta con la misma hora y el mismo cajero. El total lo calcula el
-- servidor con precio_fotos(). p_cantidad = 0 solo la anula.
--
-- Quién puede:
--   · encargado del lugar y super admin: siempre.
--   · el cajero que la hizo: mientras el turno siga abierto (y su acceso no
--     tenga más de 7 días de vencido, igual que arriba).
--
-- Idempotente: el teléfono la reintenta si se cae la señal; si p_nueva ya
-- existe, o si era "anular" y ya está anulada, devuelve sin hacer nada.
-- ---------------------------------------------------------------------
create or replace function public.corregir_venta(
  p_venta    uuid,
  p_nueva    uuid,
  p_cantidad int,
  p_metodo   public.metodo_pago,
  p_motivo   text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v  ventas%rowtype;
  t  turnos%rowtype;
  yo perfiles%rowtype;
  antes text;
begin
  if p_cantidad is null or p_cantidad < 0 or p_cantidad > 500 then
    raise exception 'Cantidad inválida';
  end if;

  -- Reintento de una corrección que ya entró
  if p_cantidad > 0 and exists (select 1 from ventas where id = p_nueva) then
    return p_nueva;
  end if;

  select * into v from ventas where id = p_venta for update;
  if not found then raise exception 'La venta no existe'; end if;

  select * into yo from perfiles where id = auth.uid() and activo;
  if not found then raise exception 'Tu acceso está desactivado'; end if;

  select * into t from turnos where id = v.turno_id;

  if not (
    public.administra_lugar(v.lugar_id)
    or (v.cajero_id = auth.uid()
        and yo.rol = 'cajero'
        and t.estado = 'abierto'
        and (yo.expira_en is null or now() <= yo.expira_en + interval '7 days'))
  ) then
    if v.cajero_id = auth.uid() and t.estado = 'cerrado' then
      raise exception 'El turno ya se cerró: pedile al encargado que la corrija';
    end if;
    raise exception 'Solo quien hizo la venta o el encargado la puede corregir';
  end if;

  if v.anulada then
    if p_cantidad = 0 then return null; end if;       -- reintento de "borrar"
    raise exception 'Esa venta ya estaba anulada';
  end if;

  antes := format('antes %s %s, %s', v.cantidad, case when v.cantidad = 1 then 'foto' else 'fotos' end,
                  case v.metodo when 'sinpe' then 'SINPE' else 'efectivo' end);

  update ventas
     set anulada = true,
         motivo_anulacion = case
           when p_cantidad = 0 then coalesce(nullif(trim(p_motivo), ''), 'Borrada') || ' (' || antes || ')'
           else 'Corregida: ' || coalesce(nullif(trim(p_motivo), '') || ' · ', '') || antes
         end
   where id = p_venta;                                 -- tg_venta_anular pone anulada_por

  if p_cantidad = 0 then return null; end if;

  -- venta_preparar recalcula total y lugar; la hora es la de la venta original
  insert into ventas (id, turno_id, cantidad, metodo, vendida_en)
  values (p_nueva, v.turno_id, p_cantidad, p_metodo, v.vendida_en);

  -- La venta sigue siendo de quien la hizo (el trigger pone auth.uid())
  update ventas set cajero_id = v.cajero_id where id = p_nueva;

  return p_nueva;
end $$;

revoke all on function public.corregir_venta(uuid, uuid, int, public.metodo_pago, text) from anon, public;
grant execute on function public.corregir_venta(uuid, uuid, int, public.metodo_pago, text) to authenticated;
