-- =====================================================================
-- Fotografía Caja — esquema inicial
-- Correr completo en el SQL Editor del proyecto nuevo de Supabase.
-- Roles: super_admin, encargado (de un lugar), cajero, impresor.
-- Montos en colones enteros.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tipos ----------
create type public.rol_usuario  as enum ('super_admin', 'encargado', 'cajero', 'impresor');
create type public.modo_extra   as enum ('por_foto', 'repetir_paquetes');
create type public.metodo_pago  as enum ('efectivo', 'sinpe');
create type public.estado_turno as enum ('abierto', 'cerrado');

-- ---------- Tablas ----------
create table public.lugares (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null unique check (length(trim(nombre)) > 0),
  precio_foto   int  not null default 3000 check (precio_foto > 0),
  precio_extra  int  not null default 2500 check (precio_extra >= 0),
  modo_extra    public.modo_extra not null default 'por_foto',
  costo_hoja    int  not null default 0 check (costo_hoja >= 0),
  activo        boolean not null default true,
  creado_en     timestamptz not null default now()
);

create table public.perfiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null,
  usuario     text not null unique,
  rol         public.rol_usuario not null,
  lugar_id    uuid references public.lugares (id) on delete restrict,
  activo      boolean not null default true,
  expira_en   timestamptz,
  creado_por  uuid references auth.users (id) on delete set null,
  creado_en   timestamptz not null default now(),
  constraint perfil_lugar_obligatorio check (rol = 'super_admin' or lugar_id is not null)
);

create table public.paquetes (
  id        uuid primary key default gen_random_uuid(),
  lugar_id  uuid not null references public.lugares (id) on delete cascade,
  cantidad  int  not null check (cantidad > 0),
  precio    int  not null check (precio > 0),
  activo    boolean not null default true,
  unique (lugar_id, cantidad)
);

create table public.eventos (
  id          uuid primary key default gen_random_uuid(),
  lugar_id    uuid not null references public.lugares (id) on delete restrict,
  nombre      text not null check (length(trim(nombre)) > 0),
  fecha       date not null default current_date,
  cerrado     boolean not null default false,
  creado_por  uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en   timestamptz not null default now()
);

create table public.turnos (
  id             uuid primary key default gen_random_uuid(),
  evento_id      uuid not null references public.eventos (id) on delete cascade,
  lugar_id       uuid not null references public.lugares (id) on delete restrict,
  nombre         text not null default 'Turno',
  estado         public.estado_turno not null default 'abierto',
  papel_inicial  int check (papel_inicial >= 0),
  papel_sucio    int not null default 0 check (papel_sucio >= 0),
  papel_final    int check (papel_final >= 0),
  abierto_en     timestamptz not null default now(),
  cerrado_en     timestamptz,
  cerrado_por    uuid references auth.users (id) on delete set null
);

create table public.ventas (
  id                uuid primary key,              -- lo genera el teléfono (crypto.randomUUID) para sincronizar sin duplicar
  turno_id          uuid not null references public.turnos (id) on delete restrict,
  lugar_id          uuid not null references public.lugares (id) on delete restrict,
  cantidad          int  not null check (cantidad > 0 and cantidad <= 500),
  total             int  not null default 0,
  metodo            public.metodo_pago not null default 'efectivo',
  cajero_id         uuid references auth.users (id) on delete set null default auth.uid(),
  vendida_en        timestamptz not null default now(),
  recibida_en       timestamptz not null default now(),
  anulada           boolean not null default false,
  motivo_anulacion  text,
  anulada_por       uuid references auth.users (id) on delete set null
);

create table public.gastos (
  id          uuid primary key default gen_random_uuid(),
  evento_id   uuid not null references public.eventos (id) on delete cascade,
  lugar_id    uuid not null references public.lugares (id) on delete restrict,
  concepto    text not null check (length(trim(concepto)) > 0),
  monto       int  not null check (monto > 0),
  creado_por  uuid references auth.users (id) on delete set null default auth.uid(),
  creado_en   timestamptz not null default now()
);

create index on public.perfiles (lugar_id);
create index on public.eventos (lugar_id, fecha desc);
create index on public.turnos (evento_id);
create index on public.turnos (lugar_id, cerrado_en desc);
create index on public.ventas (turno_id);
create index on public.ventas (lugar_id, vendida_en desc);
create index on public.ventas (cajero_id, vendida_en desc);
create index on public.gastos (evento_id);

-- ---------- Funciones de sesión (quién soy) ----------
create or replace function public.mi_rol() returns public.rol_usuario
language sql stable security definer set search_path = public as $$
  select rol from perfiles
  where id = auth.uid() and activo and (expira_en is null or expira_en > now())
$$;

create or replace function public.mi_lugar() returns uuid
language sql stable security definer set search_path = public as $$
  select lugar_id from perfiles
  where id = auth.uid() and activo and (expira_en is null or expira_en > now())
$$;

create or replace function public.es_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() = 'super_admin', false)
$$;

create or replace function public.puede_ver_lugar(p_lugar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_super_admin() or (public.mi_lugar() is not null and public.mi_lugar() = p_lugar)
$$;

create or replace function public.administra_lugar(p_lugar uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_super_admin()
      or (public.mi_rol() = 'encargado' and public.mi_lugar() = p_lugar)
$$;

-- ---------- Precio según paquetes ----------
-- Paquete exacto si existe. Si la cantidad pasa del paquete más grande:
--   por_foto          -> precio del paquete mayor + extra × precio_extra
--   repetir_paquetes  -> paquetes mayores completos + resto
-- Una cantidad sin paquete y menor al mayor se cobra a precio_foto c/u.
create or replace function public.precio_fotos(p_lugar uuid, p_cantidad int) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  l       lugares%rowtype;
  v_exact int;
  v_max_c int;
  v_max_p int;
  v_resto int;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'Cantidad inválida';
  end if;
  select * into l from lugares where id = p_lugar;
  if not found then raise exception 'Lugar no existe'; end if;

  select precio into v_exact from paquetes
   where lugar_id = p_lugar and activo and cantidad = p_cantidad;
  if v_exact is not null then return v_exact; end if;

  select cantidad, precio into v_max_c, v_max_p from paquetes
   where lugar_id = p_lugar and activo order by cantidad desc limit 1;

  if v_max_c is null or p_cantidad < v_max_c then
    return p_cantidad * l.precio_foto;
  end if;

  if l.modo_extra = 'por_foto' then
    return v_max_p + (p_cantidad - v_max_c) * l.precio_extra;
  end if;

  v_resto := p_cantidad % v_max_c;
  return (p_cantidad / v_max_c) * v_max_p
       + case when v_resto = 0 then 0 else public.precio_fotos(p_lugar, v_resto) end;
end $$;

-- ---------- Triggers ----------
-- Lugar nuevo: paquetes por defecto 1/2/3/4 fotos.
create or replace function public.tg_lugar_paquetes_iniciales() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into paquetes (lugar_id, cantidad, precio) values
    (new.id, 1, 3000), (new.id, 2, 6000), (new.id, 3, 9000), (new.id, 4, 10000);
  return new;
end $$;
create trigger lugar_paquetes_iniciales after insert on public.lugares
  for each row execute function public.tg_lugar_paquetes_iniciales();

-- Turno: copia lugar del evento; papel inicial = papel final del último turno cerrado del lugar.
create or replace function public.tg_turno_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select lugar_id into new.lugar_id from eventos where id = new.evento_id;
  if new.lugar_id is null then raise exception 'Evento no existe'; end if;
  if new.papel_inicial is null then
    select papel_final into new.papel_inicial from turnos
     where lugar_id = new.lugar_id and estado = 'cerrado' and papel_final is not null
     order by cerrado_en desc limit 1;
  end if;
  new.estado := 'abierto';
  new.cerrado_en := null;
  new.cerrado_por := null;
  return new;
end $$;
create trigger turno_preparar before insert on public.turnos
  for each row execute function public.tg_turno_preparar();

create or replace function public.tg_turno_cambio_evento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select lugar_id into new.lugar_id from eventos where id = new.evento_id;
  return new;
end $$;
create trigger turno_cambio_evento before update of evento_id on public.turnos
  for each row execute function public.tg_turno_cambio_evento();

-- Venta: lugar del turno, precio del servidor, cajero = quien la registra.
-- Se acepta aunque llegue tarde (sin señal) si se vendió antes de cerrar el turno.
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
  new.cajero_id   := auth.uid();
  new.recibida_en := now();
  new.anulada := false; new.anulada_por := null; new.motivo_anulacion := null;
  return new;
end $$;
create trigger venta_preparar before insert on public.ventas
  for each row execute function public.tg_venta_preparar();

create or replace function public.tg_venta_anular() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.anulada and not old.anulada then
    new.anulada_por := auth.uid();
  end if;
  return new;
end $$;
create trigger venta_anular before update on public.ventas
  for each row execute function public.tg_venta_anular();

create or replace function public.tg_gasto_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select lugar_id into new.lugar_id from eventos where id = new.evento_id;
  if new.lugar_id is null then raise exception 'Evento no existe'; end if;
  if tg_op = 'INSERT' then new.creado_por := auth.uid(); end if;
  return new;
end $$;
create trigger gasto_preparar before insert or update on public.gastos
  for each row execute function public.tg_gasto_preparar();

-- ---------- Corte de papel (impresor, encargado, super admin) ----------
create or replace function public.estado_corte(p_turno uuid)
returns table (turno_id uuid, estado public.estado_turno, papel_inicial int,
               fotos_vendidas int, papel_sucio int, papel_final int,
               papel_esperado int, diferencia int)
language plpgsql stable security definer set search_path = public as $$
declare t turnos%rowtype; v_fotos int;
begin
  select * into t from turnos where id = p_turno;
  if not found or not public.puede_ver_lugar(t.lugar_id)
     or public.mi_rol() not in ('super_admin', 'encargado', 'impresor') then
    raise exception 'Sin permiso';
  end if;
  select coalesce(sum(cantidad), 0) into v_fotos from ventas where ventas.turno_id = p_turno and not anulada;
  return query select t.id, t.estado, t.papel_inicial, v_fotos, t.papel_sucio, t.papel_final,
    (t.papel_inicial - v_fotos - t.papel_sucio),
    case when t.papel_final is null or t.papel_inicial is null then null
         else t.papel_final - (t.papel_inicial - v_fotos - t.papel_sucio) end;
end $$;

create or replace function public.registrar_corte(
  p_turno uuid, p_papel_inicial int, p_papel_sucio int, p_papel_final int, p_cerrar boolean default false)
returns table (turno_id uuid, estado public.estado_turno, papel_inicial int,
               fotos_vendidas int, papel_sucio int, papel_final int,
               papel_esperado int, diferencia int)
language plpgsql security definer set search_path = public as $$
declare t turnos%rowtype;
begin
  select * into t from turnos where id = p_turno for update;
  if not found or not public.puede_ver_lugar(t.lugar_id)
     or public.mi_rol() not in ('super_admin', 'encargado', 'impresor') then
    raise exception 'Sin permiso';
  end if;
  if t.estado = 'cerrado' and not public.administra_lugar(t.lugar_id) then
    raise exception 'El turno ya está cerrado';
  end if;
  if p_papel_inicial < 0 or p_papel_sucio < 0 or p_papel_final < 0 then
    raise exception 'Las cantidades de papel no pueden ser negativas';
  end if;
  if p_cerrar and (p_papel_inicial is null or p_papel_final is null) then
    raise exception 'Para cerrar el turno se ocupa el papel inicial y el final';
  end if;

  update turnos set
    papel_inicial = coalesce(p_papel_inicial, turnos.papel_inicial),
    papel_sucio   = coalesce(p_papel_sucio, turnos.papel_sucio),
    papel_final   = coalesce(p_papel_final, turnos.papel_final),
    estado        = case when p_cerrar then 'cerrado'::estado_turno else turnos.estado end,
    cerrado_en    = case when p_cerrar then now() else turnos.cerrado_en end,
    cerrado_por   = case when p_cerrar then auth.uid() else turnos.cerrado_por end
  where id = p_turno;

  return query select * from public.estado_corte(p_turno);
end $$;

-- ---------- Reporte por evento (encargado de su lugar, super admin todos) ----------
create or replace function public.reporte_eventos(
  p_desde date default null, p_hasta date default null, p_lugar uuid default null)
returns table (evento_id uuid, evento text, fecha date, lugar_id uuid, lugar text,
               fotos int, ventas_total int, efectivo int, sinpe int,
               papel_sucio int, costo_papel int, gastos int, ganancia int)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.mi_rol() not in ('super_admin', 'encargado') then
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

-- ---------- Seguridad (RLS) ----------
alter table public.lugares  enable row level security;
alter table public.perfiles enable row level security;
alter table public.paquetes enable row level security;
alter table public.eventos  enable row level security;
alter table public.turnos   enable row level security;
alter table public.ventas   enable row level security;
alter table public.gastos   enable row level security;

revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.lugares, public.perfiles, public.paquetes,
  public.eventos, public.turnos, public.gastos to authenticated;
grant select, insert on public.ventas to authenticated;
grant update (anulada, motivo_anulacion) on public.ventas to authenticated;
grant execute on function public.mi_rol(), public.mi_lugar(), public.es_super_admin(),
  public.puede_ver_lugar(uuid), public.administra_lugar(uuid), public.precio_fotos(uuid, int),
  public.estado_corte(uuid), public.registrar_corte(uuid, int, int, int, boolean),
  public.reporte_eventos(date, date, uuid) to authenticated;

-- lugares
create policy lugares_ver on public.lugares for select to authenticated
  using (public.puede_ver_lugar(id));
create policy lugares_admin on public.lugares for all to authenticated
  using (public.es_super_admin()) with check (public.es_super_admin());

-- perfiles: cada uno ve el suyo; el encargado ve y desactiva a cajeros/impresores de su lugar.
-- Crear accesos se hace por la Edge Function crear-acceso (service role).
create policy perfiles_ver on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_super_admin()
         or (public.mi_rol() = 'encargado' and lugar_id = public.mi_lugar()));
create policy perfiles_admin on public.perfiles for all to authenticated
  using (public.es_super_admin()) with check (public.es_super_admin());
create policy perfiles_encargado_editar on public.perfiles for update to authenticated
  using (public.mi_rol() = 'encargado' and lugar_id = public.mi_lugar() and rol in ('cajero', 'impresor'))
  with check (lugar_id = public.mi_lugar() and rol in ('cajero', 'impresor'));

-- paquetes: los ve el lugar; solo el super admin los cambia.
create policy paquetes_ver on public.paquetes for select to authenticated
  using (public.puede_ver_lugar(lugar_id));
create policy paquetes_admin on public.paquetes for all to authenticated
  using (public.es_super_admin()) with check (public.es_super_admin());

-- eventos y turnos: los ve todo el lugar; los crean/editan encargado y super admin.
create policy eventos_ver on public.eventos for select to authenticated
  using (public.puede_ver_lugar(lugar_id));
create policy eventos_crear on public.eventos for insert to authenticated
  with check (public.administra_lugar(lugar_id));
create policy eventos_editar on public.eventos for update to authenticated
  using (public.administra_lugar(lugar_id)) with check (public.administra_lugar(lugar_id));
create policy eventos_borrar on public.eventos for delete to authenticated
  using (public.es_super_admin());

create policy turnos_ver on public.turnos for select to authenticated
  using (public.puede_ver_lugar(lugar_id));
create policy turnos_crear on public.turnos for insert to authenticated
  with check (public.administra_lugar(lugar_id));
create policy turnos_editar on public.turnos for update to authenticated
  using (public.administra_lugar(lugar_id)) with check (public.administra_lugar(lugar_id));
create policy turnos_borrar on public.turnos for delete to authenticated
  using (public.es_super_admin());

-- ventas: cajero ve solo las suyas; encargado las de su lugar; super admin todas.
create policy ventas_ver on public.ventas for select to authenticated
  using (public.es_super_admin()
         or (public.mi_rol() = 'encargado' and lugar_id = public.mi_lugar())
         or (public.mi_rol() = 'cajero' and cajero_id = auth.uid()));
create policy ventas_crear on public.ventas for insert to authenticated
  with check (public.mi_rol() in ('super_admin', 'encargado', 'cajero')
              and public.puede_ver_lugar(lugar_id) and cajero_id = auth.uid());
create policy ventas_anular on public.ventas for update to authenticated
  using (public.administra_lugar(lugar_id)) with check (public.administra_lugar(lugar_id));

-- gastos: encargado de su lugar y super admin.
create policy gastos_todo on public.gastos for all to authenticated
  using (public.administra_lugar(lugar_id)) with check (public.administra_lugar(lugar_id));

-- =====================================================================
-- PRIMER SUPER ADMIN
-- 1) Authentication > Users > Add user: tu correo y contraseña (Auto Confirm).
-- 2) Cambiá el correo abajo y corré estas líneas.
-- =====================================================================
-- insert into public.perfiles (id, nombre, usuario, rol)
-- select id, 'Isaías', 'isaias', 'super_admin' from auth.users where email = 'CORREO_DEL_SUPER_ADMIN';
