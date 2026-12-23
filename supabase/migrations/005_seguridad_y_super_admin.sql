-- =====================================================================
-- 005 · Seguridad de accesos + herramientas del super admin
-- PROPUESTA: correr a mano en el SQL Editor de Supabase (después de 001 a 004).
-- No cambia tablas ni borra datos. Se puede correr más de una vez.
--
-- ADEMÁS, en el panel de Supabase (esto no se puede hacer por SQL):
--   Authentication → Sign In / Providers → apagar "Allow new users to sign up".
--   Los accesos los crea la función crear-acceso, que sigue funcionando igual.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Un permiso "desconocido" tiene que ser NO
--
-- Para alguien sin perfil, desactivado o vencido, mi_rol() da NULL. En SQL,
-- "NULL not in (...)" y "not NULL" dan NULL, y un IF con NULL no se cumple:
-- la función seguía de largo en vez de decir "Sin permiso".
--   · reporte_eventos: devolvía el reporte de TODOS los lugares.
--   · corregir_venta / reabrir_cierre: dejaban pasar a un acceso vencido
--     que conociera el id de la venta o de su cierre.
-- ---------------------------------------------------------------------
create or replace function public.administra_lugar(p_lugar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    public.es_super_admin()
      or (public.mi_rol() = 'encargado' and public.mi_lugar() = p_lugar),
    false)
$$;

create or replace function public.puede_ver_lugar(p_lugar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    public.es_super_admin() or (public.mi_lugar() is not null and public.mi_lugar() = p_lugar),
    false)
$$;

create or replace function public.reporte_eventos(
  p_desde date default null, p_hasta date default null, p_lugar uuid default null)
returns table (evento_id uuid, evento text, fecha date, lugar_id uuid, lugar text,
               fotos int, ventas_total int, efectivo int, sinpe int,
               papel_sucio int, costo_papel int, gastos int, ganancia int)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.mi_rol() not in ('super_admin', 'encargado'), true) then
    raise exception 'Sin permiso';
  end if;
  if not public.es_super_admin() then
    p_lugar := public.mi_lugar();
  end if;

  return query
  with v as (
    select t.evento_id, sum(x.cantidad)::int fotos, sum(x.total)::int total,
           sum(x.total) filter (where x.metodo = 'efectivo')::int efectivo,
           sum(x.total) filter (where x.metodo = 'sinpe')::int sinpe
    from ventas x join turnos t on t.id = x.turno_id
    where not x.anulada group by t.evento_id),
  s as (select t.evento_id, sum(t.papel_sucio)::int sucio from turnos t group by t.evento_id),
  g as (select gg.evento_id, sum(gg.monto)::int monto from gastos gg group by gg.evento_id)
  select e.id, e.nombre, e.fecha, l.id, l.nombre,
         coalesce(v.fotos, 0), coalesce(v.total, 0), coalesce(v.efectivo, 0), coalesce(v.sinpe, 0),
         coalesce(s.sucio, 0),
         ((coalesce(v.fotos, 0) + coalesce(s.sucio, 0)) * l.costo_hoja)::int,
         coalesce(g.monto, 0),
         (coalesce(v.total, 0) - (coalesce(v.fotos, 0) + coalesce(s.sucio, 0)) * l.costo_hoja - coalesce(g.monto, 0))::int
  from eventos e
  join lugares l on l.id = e.lugar_id
  left join v on v.evento_id = e.id
  left join s on s.evento_id = e.id
  left join g on g.evento_id = e.id
  where (p_lugar is null or e.lugar_id = p_lugar)
    and (p_desde is null or e.fecha >= p_desde)
    and (p_hasta is null or e.fecha <= p_hasta)
  order by e.fecha desc, e.creado_en desc;
end $$;

-- ---------------------------------------------------------------------
-- 2) Las ventas no se editan "en el sitio"
-- Supabase da UPDATE completo por defecto a los usuarios con sesión; así un
-- encargado podía cambiar total o cantidad de una venta por fuera de la app.
-- Queda solo lo que la app usa para anular.
-- ---------------------------------------------------------------------
revoke all on public.ventas from authenticated;
grant select, insert on public.ventas to authenticated;
grant update (anulada, motivo_anulacion) on public.ventas to authenticated;

-- ---------------------------------------------------------------------
-- 3) El tope de 7 días de cajeros e impresores también lo cuida el servidor
-- (antes solo lo cuidaba la pantalla).
-- ---------------------------------------------------------------------
drop policy if exists perfiles_encargado_editar on public.perfiles;
create policy perfiles_encargado_editar on public.perfiles for update to authenticated
  using (public.mi_rol() = 'encargado' and lugar_id = public.mi_lugar() and rol in ('cajero', 'impresor'))
  with check (lugar_id = public.mi_lugar() and rol in ('cajero', 'impresor')
              and expira_en is not null and expira_en <= now() + interval '7 days 1 hour');

-- ---------------------------------------------------------------------
-- 4) corregir_venta: el super admin puede recuperar una venta ya anulada
-- (se anuló por error, o se corrigió y después se anuló).
-- Todo lo demás queda igual que en 002.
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
    if p_cantidad = 0 then return null; end if;       -- reintento de "anular"
    if not public.es_super_admin() then
      raise exception 'Esa venta ya estaba anulada';
    end if;
    -- las correcciones conservan la hora: misma hora, turno y cajero = la misma venta
    if exists (select 1 from ventas x
                where x.turno_id = v.turno_id and x.vendida_en = v.vendida_en
                  and x.cajero_id is not distinct from v.cajero_id and not x.anulada) then
      raise exception 'Esa venta ya tiene una corrección vigente: corregí esa';
    end if;
    update ventas
       set motivo_anulacion = 'Corregida: el super admin la recuperó · '
           || coalesce(nullif(trim(p_motivo), '') || ' · ', '') || coalesce(v.motivo_anulacion, '')
     where id = p_venta;
  else
    antes := format('antes %s %s, %s', v.cantidad, case when v.cantidad = 1 then 'foto' else 'fotos' end,
                    case v.metodo when 'sinpe' then 'SINPE' else 'efectivo' end);

    update ventas
       set anulada = true,
           motivo_anulacion = case
             when p_cantidad = 0 then coalesce(nullif(trim(p_motivo), ''), 'Anulada') || ' (' || antes || ')'
             else 'Corregida: ' || coalesce(nullif(trim(p_motivo), '') || ' · ', '') || antes
           end
     where id = p_venta;                                 -- tg_venta_anular pone anulada_por
  end if;

  if p_cantidad = 0 then return null; end if;

  -- venta_preparar recalcula total y lugar; la hora es la de la venta original
  insert into ventas (id, turno_id, cantidad, metodo, vendida_en)
  values (p_nueva, v.turno_id, p_cantidad, p_metodo, v.vendida_en);

  -- La venta sigue siendo de quien la hizo (el trigger pone auth.uid())
  update ventas set cajero_id = v.cajero_id where id = p_nueva;

  return p_nueva;
end $$;

-- ---------------------------------------------------------------------
-- 5) mover_evento: el evento se creó en el lugar equivocado
-- Pasa el evento con sus turnos, ventas, gastos y cierres al lugar correcto.
-- Lo ya vendido conserva el precio que se cobró. p_perfiles son los cajeros e
-- impresores del lugar viejo que también se pasan. Solo super admin.
-- ---------------------------------------------------------------------
create or replace function public.mover_evento(p_evento uuid, p_lugar uuid, p_perfiles uuid[] default '{}')
returns void
language plpgsql security definer set search_path = public as $$
declare v_viejo uuid;
begin
  if not public.es_super_admin() then raise exception 'Solo el super admin puede mover un evento'; end if;
  if not exists (select 1 from lugares where id = p_lugar and activo) then
    raise exception 'El lugar no existe o está inactivo';
  end if;
  select lugar_id into v_viejo from eventos where id = p_evento for update;
  if not found then raise exception 'El evento no existe'; end if;
  if v_viejo = p_lugar then return; end if;

  update eventos set lugar_id = p_lugar where id = p_evento;
  update turnos  set lugar_id = p_lugar where evento_id = p_evento;
  update gastos  set lugar_id = p_lugar where evento_id = p_evento;
  update ventas  set lugar_id = p_lugar where turno_id in (select id from turnos where evento_id = p_evento);
  update cierres_caja set lugar_id = p_lugar where turno_id in (select id from turnos where evento_id = p_evento);
  update perfiles set lugar_id = p_lugar
   where id = any (coalesce(p_perfiles, '{}')) and lugar_id = v_viejo and rol in ('cajero', 'impresor');
end $$;

revoke all on function public.mover_evento(uuid, uuid, uuid[]) from anon, public;
grant execute on function public.mover_evento(uuid, uuid, uuid[]) to authenticated;
revoke execute on function public.puede_subir_venta(uuid, timestamptz) from anon, public;
