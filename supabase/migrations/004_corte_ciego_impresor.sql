-- =====================================================================
-- 004 · Corte de papel a ciegas para el impresor
--
-- El impresor cuenta el papel (inicial, hojas dañadas, final) sin saber
-- cuántas fotos se vendieron: así no puede acomodar los números para tapar
-- fotos impresas por fuera. Al impresor el servidor le devuelve
-- fotos_vendidas, papel_esperado y diferencia en NULL.
-- Encargado y super admin siguen viendo la cuenta completa.
--
-- No cambia tablas ni datos: solo reemplaza estado_corte().
-- registrar_corte() devuelve estado_corte(), así que también queda ciego.
-- La corre el dueño a mano en el SQL Editor de Supabase.
-- =====================================================================

create or replace function public.estado_corte(p_turno uuid)
returns table (turno_id uuid, estado public.estado_turno, papel_inicial int,
               fotos_vendidas int, papel_sucio int, papel_final int,
               papel_esperado int, diferencia int)
language plpgsql stable security definer set search_path = public as $$
declare t turnos%rowtype; v_fotos int; v_ciego boolean;
begin
  select * into t from turnos where id = p_turno;
  if not found or not public.puede_ver_lugar(t.lugar_id)
     or public.mi_rol() not in ('super_admin', 'encargado', 'impresor') then
    raise exception 'Sin permiso';
  end if;

  v_ciego := public.mi_rol() = 'impresor';
  if v_ciego then
    return query select t.id, t.estado, t.papel_inicial, null::int, t.papel_sucio, t.papel_final, null::int, null::int;
    return;
  end if;

  select coalesce(sum(cantidad), 0) into v_fotos from ventas where ventas.turno_id = p_turno and not anulada;
  return query select t.id, t.estado, t.papel_inicial, v_fotos, t.papel_sucio, t.papel_final,
    (t.papel_inicial - v_fotos - t.papel_sucio),
    case when t.papel_final is null or t.papel_inicial is null then null
         else t.papel_final - (t.papel_inicial - v_fotos - t.papel_sucio) end;
end $$;

grant execute on function public.estado_corte(uuid) to authenticated;
