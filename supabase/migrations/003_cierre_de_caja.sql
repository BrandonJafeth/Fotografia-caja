-- =====================================================================
-- 003 · Cierre de caja "a ciegas" del cajero
-- El cajero no ve cuánto efectivo debería tener: al final del turno lo cuenta,
-- lo escribe, y el servidor lo compara con sus ventas en efectivo.
-- Si no cuadra, el cajero deja una nota. El encargado y el super admin lo ven.
-- Correr una vez en el SQL Editor de Supabase (después de 001 y 002).
-- =====================================================================

create table if not exists public.cierres_caja (
  id                uuid primary key default gen_random_uuid(),
  turno_id          uuid not null references public.turnos (id) on delete cascade,
  lugar_id          uuid not null references public.lugares (id) on delete restrict,
  cajero_id         uuid not null references auth.users (id) on delete cascade,
  efectivo_contado  int  not null check (efectivo_contado >= 0),
  efectivo_esperado int  not null,
  sinpe             int  not null,
  ventas            int  not null,
  diferencia        int  generated always as (efectivo_contado - efectivo_esperado) stored,
  nota              text check (char_length(nota) <= 300),
  creado_en         timestamptz not null default now(),
  unique (turno_id, cajero_id)
);
create index if not exists cierres_caja_lugar on public.cierres_caja (lugar_id);

alter table public.cierres_caja enable row level security;
-- Solo lectura directa; se escribe por las funciones de abajo (el cajero no puede inventar el "esperado").
grant select on public.cierres_caja to authenticated;

drop policy if exists cierres_ver on public.cierres_caja;
create policy cierres_ver on public.cierres_caja for select to authenticated
  using (cajero_id = auth.uid() or public.administra_lugar(lugar_id));

-- ---------------------------------------------------------------------
-- cerrar_caja: el cajero manda lo que contó. Una sola vez por turno.
-- Devuelve la fila (con la diferencia) para decirle si cuadró.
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

  select * into t from turnos where id = p_turno;
  if t.id is null then raise exception 'Turno no existe'; end if;
  if yo.rol <> 'super_admin' and yo.lugar_id is distinct from t.lugar_id then
    raise exception 'Ese turno no es de tu lugar';
  end if;

  -- ya cerró: devuelve lo que mandó (no se puede volver a contar para "acomodar" el número)
  select * into fila from cierres_caja where turno_id = p_turno and cajero_id = auth.uid();
  if fila.id is not null then return fila; end if;

  insert into cierres_caja (turno_id, lugar_id, cajero_id, efectivo_contado, efectivo_esperado, sinpe, ventas, nota)
  select p_turno, t.lugar_id, auth.uid(), p_efectivo,
         coalesce(sum(v.total) filter (where v.metodo = 'efectivo'), 0),
         coalesce(sum(v.total) filter (where v.metodo = 'sinpe'), 0),
         count(*),
         nullif(trim(p_nota), '')
    from ventas v
   where v.turno_id = p_turno and v.cajero_id = auth.uid() and not v.anulada
  returning * into fila;

  return fila;
end $$;

-- ---------------------------------------------------------------------
-- nota_cierre: si no cuadró, el cajero explica qué pasó (solo la nota).
-- ---------------------------------------------------------------------
create or replace function public.nota_cierre(p_turno uuid, p_nota text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update cierres_caja set nota = nullif(left(trim(p_nota), 300), '')
   where turno_id = p_turno and cajero_id = auth.uid();
  if not found then raise exception 'No hay cierre de caja para ese turno'; end if;
end $$;

-- ---------------------------------------------------------------------
-- reabrir_cierre: el encargado o el super admin borran un cierre para que
-- el cajero vuelva a contar (ej. se equivocó al escribir).
-- ---------------------------------------------------------------------
create or replace function public.reabrir_cierre(p_cierre uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare l uuid;
begin
  select lugar_id into l from cierres_caja where id = p_cierre;
  if l is null then raise exception 'Cierre no existe'; end if;
  if not public.administra_lugar(l) then raise exception 'Sin permiso'; end if;
  delete from cierres_caja where id = p_cierre;
end $$;

revoke all on function public.cerrar_caja(uuid, int, text), public.nota_cierre(uuid, text), public.reabrir_cierre(uuid) from anon, public;
grant execute on function public.cerrar_caja(uuid, int, text), public.nota_cierre(uuid, text), public.reabrir_cierre(uuid) to authenticated;
