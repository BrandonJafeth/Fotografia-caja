-- =====================================================================
-- 008 · Bitácora y cierres de huecos para que no se pierda plata sin rastro
-- PROPUESTA: correr a mano en el SQL Editor de Supabase, después de la 007.
-- No borra ni cambia datos. Se puede correr más de una vez.
--
--  1) Bitácora: queda anotado quién reabrió una caja (y cuánto se había
--     contado), quién cambió o borró un gasto y quién cambió el papel.
--     La escribe solo la base. La lee solo el super admin. Nadie la edita.
--  2) Una venta anulada no se puede "desanular" ni cambiarle el motivo por fuera.
--  3) Corregir solo la forma de pago ya no cambia el precio cobrado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Bitácora
-- Sin llaves foráneas a propósito: si se borra el evento, el registro queda.
-- ---------------------------------------------------------------------
create table if not exists public.bitacora (
  id         bigint generated always as identity primary key,
  creado_en  timestamptz not null default now(),
  quien      uuid default auth.uid(),
  lugar_id   uuid,
  evento_id  uuid,
  turno_id   uuid,
  accion     text not null,
  detalle    text not null
);
create index if not exists bitacora_turno on public.bitacora (turno_id);
create index if not exists bitacora_evento on public.bitacora (evento_id);

alter table public.bitacora enable row level security;
revoke all on public.bitacora from anon, authenticated;
grant select on public.bitacora to authenticated;
drop policy if exists bitacora_ver on public.bitacora;
create policy bitacora_ver on public.bitacora for select to authenticated
  using (public.es_super_admin());

-- 12500 → ₡12 500 (con espacio que no parte la línea)
create or replace function public.colones(p int) returns text
language sql immutable set search_path = public as $$
  select '₡' || replace(trim(to_char(p, 'FM999G999G999')), ',', chr(160))
$$;

-- Volver a abrir la caja borra el conteo: aquí queda cuánto era.
create or replace function public.tg_bitacora_cierre() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into bitacora (lugar_id, turno_id, accion, detalle)
  values (old.lugar_id, old.turno_id, 'caja_reabierta',
    'Volvió a abrir la caja. Se habían contado ' || public.colones(old.efectivo_contado)
    || ' y debían ser ' || public.colones(old.efectivo_esperado)
    || case when old.diferencia < 0 then ': faltaban ' || public.colones(-old.diferencia)
            when old.diferencia > 0 then ': sobraban ' || public.colones(old.diferencia)
            else ': cuadraba' end
    || coalesce('. Nota: ' || old.nota, ''));
  return null;
end $$;
drop trigger if exists bitacora_cierre on public.cierres_caja;
create trigger bitacora_cierre after delete on public.cierres_caja
  for each row execute function public.tg_bitacora_cierre();

create or replace function public.tg_bitacora_gasto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into bitacora (lugar_id, evento_id, accion, detalle)
    values (old.lugar_id, old.evento_id, 'gasto_borrado',
      'Borró el gasto "' || old.concepto || '" de ' || public.colones(old.monto));
  elsif new.monto is distinct from old.monto or new.concepto is distinct from old.concepto then
    insert into bitacora (lugar_id, evento_id, accion, detalle)
    values (new.lugar_id, new.evento_id, 'gasto_cambiado',
      'Cambió el gasto "' || old.concepto || '" de ' || public.colones(old.monto)
      || ' a "' || new.concepto || '" de ' || public.colones(new.monto));
  end if;
  return null;
end $$;
drop trigger if exists bitacora_gasto on public.gastos;
create trigger bitacora_gasto after update or delete on public.gastos
  for each row execute function public.tg_bitacora_gasto();

-- Papel: solo cuando se cambia un número que ya estaba puesto.
create or replace function public.tg_bitacora_papel() returns trigger
language plpgsql security definer set search_path = public as $$
declare d text := '';
begin
  if old.papel_inicial is not null and new.papel_inicial is distinct from old.papel_inicial then
    d := d || format(' Al empezar: de %s a %s.', old.papel_inicial, coalesce(new.papel_inicial::text, 'vacío'));
  end if;
  if old.papel_sucio > 0 and new.papel_sucio is distinct from old.papel_sucio then
    d := d || format(' Hojas malas: de %s a %s.', old.papel_sucio, coalesce(new.papel_sucio::text, 'vacío'));
  end if;
  if old.papel_final is not null and new.papel_final is distinct from old.papel_final then
    d := d || format(' Al final: de %s a %s.', old.papel_final, coalesce(new.papel_final::text, 'vacío'));
  end if;
  if d <> '' then
    insert into bitacora (lugar_id, evento_id, turno_id, accion, detalle)
    values (new.lugar_id, new.evento_id, new.id, 'papel_cambiado', 'Cambió el papel.' || d);
  end if;
  return null;
end $$;
drop trigger if exists bitacora_papel on public.turnos;
create trigger bitacora_papel after update on public.turnos
  for each row execute function public.tg_bitacora_papel();

-- Son de uso interno: que nadie las llame por la API.
revoke all on function public.colones(int), public.tg_bitacora_cierre(), public.tg_bitacora_gasto(),
  public.tg_bitacora_papel() from anon, authenticated, public;

-- ---------------------------------------------------------------------
-- 2) Lo anulado queda anulado
-- El super admin "vuelve a poner" una venta con corregir_venta, que crea otra
-- y deja rastro. auth.uid() es null solo en el SQL Editor (el dueño).
-- ---------------------------------------------------------------------
create or replace function public.tg_venta_anulada_fija() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.anulada and auth.uid() is not null then
    if not coalesce(new.anulada, false) then
      raise exception 'Una venta anulada no se puede volver a activar: usá "Volver a poner"';
    end if;
    if new.motivo_anulacion is distinct from old.motivo_anulacion and not public.es_super_admin() then
      raise exception 'El motivo de una venta anulada no se puede cambiar';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists venta_anulada_fija on public.ventas;
create trigger venta_anulada_fija before update on public.ventas
  for each row execute function public.tg_venta_anulada_fija();
revoke all on function public.tg_venta_anulada_fija() from anon, authenticated, public;

-- ---------------------------------------------------------------------
-- 3) corregir_venta: igual que en 005, menos el precio (ver el final)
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

  -- La venta sigue siendo de quien la hizo (el trigger pone auth.uid()).
  -- Misma cantidad = mismo cobro: si el precio del lugar cambió después, no se recalcula.
  update ventas
     set cajero_id = v.cajero_id,
         total = case when p_cantidad = v.cantidad then v.total else total end
   where id = p_nueva;

  return p_nueva;
end $$;

revoke all on function public.corregir_venta(uuid, uuid, int, public.metodo_pago, text) from anon, public;
grant execute on function public.corregir_venta(uuid, uuid, int, public.metodo_pago, text) to authenticated;

-- que la API vea lo nuevo de una vez
notify pgrst, 'reload schema';
