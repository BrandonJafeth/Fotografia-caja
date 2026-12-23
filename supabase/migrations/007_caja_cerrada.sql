-- =====================================================================
-- 007 · Una sola caja por turno, y quién atiende el lugar
-- Antes cada cajero cerraba solo sus ventas y podía seguir vendiendo después.
-- Ahora:
--  1) La caja es del turno completo: la cierra quien tiene la plata (cajero,
--     encargado o super admin) y cuenta las ventas de todos.
--  2) Con la caja cerrada ya no se vende en ese turno hasta que el encargado o
--     el super admin la vuelvan a abrir.
--  3) Si después del cierre se corrige una venta, o entra una que estaba sin
--     señal, lo esperado se recalcula solo.
--  4) El super admin se puede poner como encargado de un lugar.
-- Agrega dos columnas; no borra datos. Se puede correr más de una vez.
-- Correr en el SQL Editor de Supabase (después de 003, 005 y 006).
-- =====================================================================

-- Los cierres viejos quedan en false: esos eran solo de las ventas de esa persona.
alter table public.cierres_caja add column if not exists turno_completo boolean not null default false;
create unique index if not exists cierres_caja_un_turno on public.cierres_caja (turno_id) where turno_completo;

-- El super admin que atiende el lugar como encargado (null = nadie).
alter table public.lugares add column if not exists atendido_por uuid references public.perfiles (id) on delete set null;

-- Los demás cajeros del lugar tienen que saber que la caja ya se cerró. El impresor no la ve (corte a ciegas).
drop policy if exists cierres_ver on public.cierres_caja;
create policy cierres_ver on public.cierres_caja for select to authenticated
  using (cajero_id = auth.uid() or public.administra_lugar(lugar_id)
         or (turno_completo and coalesce(public.mi_rol() = 'cajero' and lugar_id = public.mi_lugar(), false)));

-- ---------------------------------------------------------------------
-- cerrar_caja: ahora suma las ventas de todo el turno. Una vez por turno.
-- ---------------------------------------------------------------------
create or replace function public.cerrar_caja(p_turno uuid, p_efectivo int, p_nota text default null)
returns public.cierres_caja
language plpgsql security definer set search_path = public as $$
declare
  t   turnos;
  yo  perfiles;
  fila cierres_caja;
begin
  if p_efectivo is null or p_efectivo < 0 then raise exception 'Monto inválido'; end if;

  select * into yo from perfiles where id = auth.uid();
  if yo.id is null or not yo.activo
     or (yo.expira_en is not null and now() > yo.expira_en + interval '7 days') then
    raise exception 'Tu acceso está desactivado o vencido';
  end if;
  if yo.rol not in ('cajero', 'encargado', 'super_admin') then
    raise exception 'Solo quien vende cierra caja';
  end if;

  -- for update: si dos personas cierran a la vez, la segunda espera y ve que ya está cerrada
  select * into t from turnos where id = p_turno for update;
  if t.id is null then raise exception 'Turno no existe'; end if;
  if yo.rol <> 'super_admin' and yo.lugar_id is distinct from t.lugar_id then
    raise exception 'Ese turno no es de tu lugar';
  end if;

  -- ya cerró: devuelve lo que mandó (no se puede volver a contar para "acomodar" el número)
  select * into fila from cierres_caja where turno_id = p_turno and cajero_id = auth.uid();
  if fila.id is not null then return fila; end if;
  if exists (select 1 from cierres_caja where turno_id = p_turno and turno_completo) then
    raise exception 'La caja de este turno ya la cerró otra persona';
  end if;

  insert into cierres_caja (turno_id, lugar_id, cajero_id, efectivo_contado, efectivo_esperado, sinpe, ventas, nota, turno_completo)
  select p_turno, t.lugar_id, auth.uid(), p_efectivo,
         coalesce(sum(v.total) filter (where v.metodo = 'efectivo'), 0),
         coalesce(sum(v.total) filter (where v.metodo = 'sinpe'), 0),
         count(*),
         nullif(trim(p_nota), ''),
         true
    from ventas v
   where v.turno_id = p_turno and not v.anulada
  returning * into fila;

  return fila;
end $$;

-- ---------------------------------------------------------------------
-- Venta nueva con la caja ya cerrada: se rechaza. Las hechas ANTES del cierre
-- que suben tarde sí entran. Quien administra queda por fuera: corrige ventas
-- (y lo esperado se recalcula abajo).
-- ---------------------------------------------------------------------
create or replace function public.tg_venta_caja_cerrada() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.administra_lugar(new.lugar_id) then return new; end if;
  -- reintento de una venta que ya entró: lo resuelve el "on conflict do nothing"
  if exists (select 1 from ventas where id = new.id) then return new; end if;
  if exists (select 1 from cierres_caja c
              where c.turno_id = new.turno_id and (c.turno_completo or c.cajero_id = new.cajero_id)
                and new.vendida_en > c.creado_en) then
    raise exception 'La caja de este turno ya se cerró: pedile al encargado que la vuelva a abrir';
  end if;
  return new;
end $$;

-- Los triggers corren por orden alfabético: este va después de venta_preparar,
-- que es el que pone el cajero y el lugar.
drop trigger if exists venta_tras_cierre on public.ventas;
create trigger venta_tras_cierre before insert on public.ventas
  for each row execute function public.tg_venta_caja_cerrada();

-- El cajero tampoco corrige ni anula una venta que ya se contó.
create or replace function public.tg_venta_anular_caja_cerrada() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.anulada and not old.anulada
     and not public.administra_lugar(old.lugar_id)
     and exists (select 1 from cierres_caja c
                  where c.turno_id = old.turno_id and (c.turno_completo or c.cajero_id = old.cajero_id)) then
    raise exception 'La caja de este turno ya se cerró: pedile al encargado que corrija la venta';
  end if;
  return new;
end $$;

drop trigger if exists venta_anular_tras_cierre on public.ventas;
create trigger venta_anular_tras_cierre before update on public.ventas
  for each row execute function public.tg_venta_anular_caja_cerrada();

-- ---------------------------------------------------------------------
-- Cambió una venta de un turno con la caja cerrada: se vuelve a sumar.
-- Lo que la persona contó no se toca; solo lo esperado (y la diferencia).
-- ---------------------------------------------------------------------
create or replace function public.tg_venta_recalcular_cierre() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update cierres_caja c
     set efectivo_esperado = s.efectivo, sinpe = s.sinpe, ventas = s.ventas
    from (select k.id,
                 coalesce(sum(v.total) filter (where v.metodo = 'efectivo'), 0) as efectivo,
                 coalesce(sum(v.total) filter (where v.metodo = 'sinpe'), 0) as sinpe,
                 count(v.id) as ventas
            from cierres_caja k
            left join ventas v on v.turno_id = k.turno_id and not v.anulada
                              and (k.turno_completo or v.cajero_id = k.cajero_id)
           where k.turno_id = new.turno_id
           group by k.id) s
   where c.id = s.id;
  return null;
end $$;

drop trigger if exists venta_recalcular_cierre on public.ventas;
create trigger venta_recalcular_cierre after insert or update of anulada, cajero_id, total, metodo on public.ventas
  for each row execute function public.tg_venta_recalcular_cierre();
