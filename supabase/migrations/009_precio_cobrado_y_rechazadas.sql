-- =====================================================================
-- 009 · Precio cobrado sin señal y ventas rechazadas a la vista
-- PROPUESTA: correr a mano en el SQL Editor de Supabase, después de la 008.
-- No borra ni cambia ventas. Se puede correr más de una vez.
-- Si alguna vez se vuelve a correr la 008, correr esta otra vez después.
--
--  1) Si cambia un precio y un teléfono sin señal cobró el anterior, la venta
--     queda por lo que de verdad se cobró. Solo valen precios que existieron en
--     ese lugar hace poco: el teléfono no puede inventar un monto.
--  2) Una venta que la base rechaza queda anotada aparte. El encargado o el
--     super admin dicen desde su teléfono si se vendió o no.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Precios anteriores
-- precios[n] = lo que costaban n fotos justo antes del cambio.
-- ---------------------------------------------------------------------
create table if not exists public.precios_anteriores (
  id        bigint generated always as identity primary key,
  lugar_id  uuid not null references public.lugares (id) on delete cascade,
  hasta     timestamptz not null default now(),
  precios   int[] not null
);
create index if not exists precios_anteriores_lugar on public.precios_anteriores (lugar_id, hasta desc);
alter table public.precios_anteriores enable row level security;
revoke all on public.precios_anteriores from anon, authenticated;   -- solo la usa la base

create or replace function public.tg_guardar_precios() returns trigger
language plpgsql security definer set search_path = public as $$
declare l uuid;
begin
  if tg_table_name = 'lugares' then l := old.id;
  elsif tg_op = 'INSERT' then l := new.lugar_id;
  else l := old.lugar_id; end if;

  -- Fuera: los paquetes que trae un lugar recién creado, un lugar que se está
  -- borrando, y los pasos intermedios de un mismo Guardar (basta el primero).
  if pg_trigger_depth() = 1
     and exists (select 1 from lugares where id = l)
     and not exists (select 1 from precios_anteriores where lugar_id = l and hasta = now()) then
    insert into precios_anteriores (lugar_id, precios)
    select l, array_agg(public.precio_fotos(l, n) order by n) from generate_series(1, 500) n;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

drop trigger if exists guardar_precios on public.paquetes;
create trigger guardar_precios before insert or update or delete on public.paquetes
  for each row execute function public.tg_guardar_precios();
drop trigger if exists guardar_precios on public.lugares;
create trigger guardar_precios before update of precio_foto, precio_extra, modo_extra on public.lugares
  for each row when (old.precio_foto is distinct from new.precio_foto
                  or old.precio_extra is distinct from new.precio_extra
                  or old.modo_extra is distinct from new.modo_extra)
  execute function public.tg_guardar_precios();

-- El teléfono guarda los precios hasta 7 días y tiene 7 días para subir la venta.
create or replace function public.cobro_valido(p_lugar uuid, p_cantidad int, p_cobrado int, p_vendida_en timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from precios_anteriores a
     where a.lugar_id = p_lugar and a.precios[p_cantidad] = p_cobrado
       and a.hasta >= greatest(p_vendida_en, now() - interval '7 days') - interval '7 days')
$$;

-- Lo que dijo el teléfono que cobró (null en ventas viejas).
alter table public.ventas add column if not exists cobrado int;

-- Igual que en 001, menos el total: respeta un precio anterior de verdad.
create or replace function public.tg_venta_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
declare t turnos%rowtype;
begin
  select * into t from turnos where id = new.turno_id;
  if not found then raise exception 'Turno no existe'; end if;
  if t.estado = 'cerrado' and new.vendida_en > t.cerrado_en then
    raise exception 'El turno ya estaba cerrado cuando se hizo la venta';
  end if;
  if new.vendida_en > now() + interval '10 minutes' then
    new.vendida_en := now();
  end if;
  new.lugar_id    := t.lugar_id;
  new.total       := public.precio_fotos(t.lugar_id, new.cantidad);
  if new.cobrado is distinct from new.total and new.cobrado is not null
     and public.cobro_valido(t.lugar_id, new.cantidad, new.cobrado, new.vendida_en) then
    new.total := new.cobrado;
  end if;
  new.cajero_id   := auth.uid();
  new.recibida_en := now();
  new.anulada := false; new.anulada_por := null; new.motivo_anulacion := null;
  return new;
end $$;

-- corregir_venta: igual que en 008, más p_cobrado (lo que mostró el teléfono).
drop function if exists public.corregir_venta(uuid, uuid, int, public.metodo_pago, text);
create or replace function public.corregir_venta(
  p_venta    uuid,
  p_nueva    uuid,
  p_cantidad int,
  p_metodo   public.metodo_pago,
  p_motivo   text default null,
  p_cobrado  int default null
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
  insert into ventas (id, turno_id, cantidad, metodo, vendida_en, cobrado)
  values (p_nueva, v.turno_id, p_cantidad, p_metodo, v.vendida_en, p_cobrado);

  -- La venta sigue siendo de quien la hizo (el trigger pone auth.uid()).
  -- Misma cantidad = mismo cobro: si el precio del lugar cambió después, no se recalcula.
  update ventas
     set cajero_id = v.cajero_id,
         total = case when p_cantidad = v.cantidad then v.total else total end
   where id = p_nueva;

  return p_nueva;
end $$;

revoke all on function public.corregir_venta(uuid, uuid, int, public.metodo_pago, text, int) from anon, public;
grant execute on function public.corregir_venta(uuid, uuid, int, public.metodo_pago, text, int) to authenticated;

-- ---------------------------------------------------------------------
-- 2) Ventas rechazadas
-- ---------------------------------------------------------------------
create table if not exists public.ventas_rechazadas (
  id            uuid primary key,                  -- el mismo id de la venta
  turno_id      uuid not null references public.turnos (id) on delete cascade,
  cajero_id     uuid,
  reportada_por uuid,
  cantidad      int  not null check (cantidad between 1 and 500),
  total         int  not null check (total >= 0),
  metodo        public.metodo_pago not null,
  vendida_en    timestamptz not null,
  motivo        text,
  creado_en     timestamptz not null default now(),
  resuelta_en   timestamptz,
  resuelta_por  uuid,
  aceptada      boolean
);
create index if not exists ventas_rechazadas_abiertas on public.ventas_rechazadas (creado_en) where resuelta_en is null;

alter table public.ventas_rechazadas enable row level security;
revoke all on public.ventas_rechazadas from anon, authenticated;
grant select on public.ventas_rechazadas to authenticated;
drop policy if exists rechazadas_ver on public.ventas_rechazadas;
create policy rechazadas_ver on public.ventas_rechazadas for select to authenticated
  using (public.administra_lugar((select t.lugar_id from public.turnos t where t.id = turno_id)));

-- La llama el teléfono que tiene la venta. Sirve con el acceso vencido: justo
-- ahí es cuando se rechazan. Devuelve true si ya se resolvió (puede quitarla).
create or replace function public.reportar_rechazada(
  p_id uuid, p_turno uuid, p_cajero uuid, p_cantidad int, p_metodo public.metodo_pago,
  p_total int, p_vendida_en timestamptz, p_motivo text) returns boolean
language plpgsql security definer set search_path = public as $$
declare yo perfiles%rowtype; l uuid;
begin
  if exists (select 1 from ventas where id = p_id) then return true; end if;
  select lugar_id into l from turnos where id = p_turno;
  select * into yo from perfiles where id = auth.uid();
  if yo.id is null or l is null or yo.rol = 'impresor'
     or (yo.rol <> 'super_admin' and yo.lugar_id is distinct from l) then
    raise exception 'Sin permiso';
  end if;
  insert into ventas_rechazadas (id, turno_id, cajero_id, reportada_por, cantidad, total, metodo, vendida_en, motivo)
  values (p_id, p_turno,
          -- quien vendió, si es de ese lugar; si no, quien la reporta
          coalesce((select id from perfiles where id = p_cajero and (lugar_id = l or rol = 'super_admin')), yo.id),
          yo.id, p_cantidad, p_total, p_metodo, least(p_vendida_en, now()), left(p_motivo, 300))
  on conflict (id) do nothing;
  return exists (select 1 from ventas_rechazadas where id = p_id and resuelta_en is not null);
end $$;

-- Encargado del lugar o super admin: ¿se vendió de verdad?
create or replace function public.resolver_rechazada(p_id uuid, p_aceptar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r ventas_rechazadas%rowtype; t turnos%rowtype;
begin
  select * into r from ventas_rechazadas where id = p_id for update;
  if not found then raise exception 'Esa venta ya no está'; end if;
  select * into t from turnos where id = r.turno_id;
  if not public.administra_lugar(t.lugar_id) then raise exception 'Sin permiso'; end if;
  if r.resuelta_en is not null then return; end if;

  if coalesce(p_aceptar, false) then
    -- turno ya cerrado: entra con la hora del cierre, para que cuente en ese turno
    insert into ventas (id, turno_id, cantidad, metodo, vendida_en, cobrado)
    values (r.id, r.turno_id, r.cantidad, r.metodo, least(r.vendida_en, coalesce(t.cerrado_en, r.vendida_en)), r.total)
    on conflict (id) do nothing;
    -- quien la acepta vio el monto; la venta sigue siendo de quien la hizo
    update ventas set cajero_id = r.cajero_id, total = r.total where id = r.id;
  end if;
  update ventas_rechazadas
     set resuelta_en = now(), resuelta_por = auth.uid(), aceptada = coalesce(p_aceptar, false)
   where id = p_id;
end $$;

-- Si el teléfono la reintenta y entra, se quita sola de la lista.
create or replace function public.tg_rechazada_entro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update ventas_rechazadas set resuelta_en = now(), resuelta_por = auth.uid(), aceptada = true
   where id = new.id and resuelta_en is null;
  return null;
end $$;
drop trigger if exists rechazada_entro on public.ventas;
create trigger rechazada_entro after insert on public.ventas
  for each row execute function public.tg_rechazada_entro();

revoke all on function public.tg_guardar_precios(), public.tg_rechazada_entro(),
  public.cobro_valido(uuid, int, int, timestamptz) from anon, authenticated, public;
revoke all on function public.reportar_rechazada(uuid, uuid, uuid, int, public.metodo_pago, int, timestamptz, text),
  public.resolver_rechazada(uuid, boolean) from anon, public;
grant execute on function public.reportar_rechazada(uuid, uuid, uuid, int, public.metodo_pago, int, timestamptz, text),
  public.resolver_rechazada(uuid, boolean) to authenticated;

-- que la API vea lo nuevo de una vez
notify pgrst, 'reload schema';
