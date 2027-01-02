-- Lote transaccional sujeto a los permisos y RLS del usuario autenticado.
create function public.cartera_aplicar_lote(lote jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  actor text := auth.uid();
  operacion jsonb;
  tipo text;
  accion text;
  identificador text;
  contenido jsonb;
  version_anterior uuid;
  version_resultado uuid;
  resultados jsonb := '[]'::jsonb;
begin
  if actor is null then raise exception 'Se requiere una sesión válida'; end if;
  if pg_catalog.jsonb_typeof(lote) is distinct from 'array' then
    raise exception 'Lote inválido';
  end if;
  if pg_catalog.jsonb_array_length(lote) not between 1 and 100 or pg_catalog.octet_length(lote::text) > 1048576 then
    raise exception 'Tamaño de lote inválido';
  end if;
  for operacion in select value from pg_catalog.jsonb_array_elements(lote) loop
    tipo := operacion->>'tipo'; accion := operacion->>'accion'; identificador := operacion->>'id'; contenido := operacion->'datos';
    if pg_catalog.jsonb_typeof(operacion) is distinct from 'object'
       or tipo not in ('proceso', 'registro') or accion not in ('crear', 'editar', 'eliminar')
       or tipo is null or accion is null or pg_catalog.jsonb_typeof(operacion->'id') is distinct from 'string'
       or pg_catalog.length(pg_catalog.btrim(identificador)) not between 1 and 200 then
      raise exception 'Operación inválida';
    end if;
    if accion <> 'eliminar' and (pg_catalog.jsonb_typeof(contenido) is distinct from 'object'
        or contenido->>'id' is distinct from identificador
        or (tipo = 'registro' and (pg_catalog.jsonb_typeof(contenido->'processId') is distinct from 'string'
          or pg_catalog.length(pg_catalog.btrim(contenido->>'processId')) not between 1 and 200))) then
      raise exception 'Datos inválidos';
    end if;
    if accion <> 'crear' then
      if pg_catalog.jsonb_typeof(operacion->'version') is distinct from 'string'
        or (operacion->>'version') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'Versión inválida';
      end if;
      version_anterior := (operacion->>'version')::uuid;
    end if;
    version_resultado := null;
    if tipo = 'proceso' then
      if accion = 'crear' then
        insert into public.cartera_procesos_nube(owner_id,id,datos) values(actor,identificador,contenido) returning version into version_resultado;
      elsif accion = 'editar' then
        update public.cartera_procesos_nube set datos=contenido where owner_id=actor and id=identificador and version=version_anterior returning version into version_resultado;
      else
        delete from public.cartera_procesos_nube where owner_id=actor and id=identificador and version=version_anterior returning version into version_resultado;
      end if;
    else
      if accion = 'crear' then
        insert into public.cartera_registros_nube(owner_id,id,proceso_id,datos) values(actor,identificador,contenido->>'processId',contenido) returning version into version_resultado;
      elsif accion = 'editar' then
        update public.cartera_registros_nube set datos=contenido, proceso_id=contenido->>'processId' where owner_id=actor and id=identificador and version=version_anterior returning version into version_resultado;
      else
        delete from public.cartera_registros_nube where owner_id=actor and id=identificador and version=version_anterior returning version into version_resultado;
      end if;
    end if;
    if version_resultado is null then raise exception 'Registro modificado o no disponible'; end if;
    resultados := resultados || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('tipo',tipo,'id',identificador,'version',version_resultado));
  end loop;
  return resultados;
end;
$$;
revoke all on function public.cartera_aplicar_lote(jsonb) from public, anon;
grant execute on function public.cartera_aplicar_lote(jsonb) to authenticated;
--
-- Write your SQL in this file before you apply or deploy it. A file that holds
-- only comments is still recorded as applied, and adding SQL to it afterwards
-- fails with a checksum mismatch.
--
-- Example: a table that each signed-in user can read and write only their own
-- rows of. Uncomment it and change the names, or replace it.
-- - A new table has no grants, so Data API requests to it fail with
--   permission denied until you grant a role.
-- - Keep row level security on, with a policy for each operation that you
--   grant. Grant anon only what signed-out visitors may read or write.
--
-- create table public.notes (
--   id       bigint generated always as identity primary key,
--   owner_id text not null default auth.uid(),
--   body     text not null
-- );
-- create index notes_owner_idx on public.notes (owner_id);
-- alter table public.notes enable row level security;
--
-- create policy "notes_select_own" on public.notes for select
--   to authenticated using ((select auth.uid()) = owner_id);
-- create policy "notes_insert_own" on public.notes for insert
--   to authenticated with check ((select auth.uid()) = owner_id);
-- create policy "notes_update_own" on public.notes for update
--   to authenticated using ((select auth.uid()) = owner_id)
--   with check ((select auth.uid()) = owner_id);
-- create policy "notes_delete_own" on public.notes for delete
--   to authenticated using ((select auth.uid()) = owner_id);
--
-- grant select, insert, update, delete on public.notes to authenticated;
