-- version de concurrencia cartera nube
-- Versiones opacas para detectar escrituras simultáneas sin copiar datos locales.
alter table public.cartera_procesos_nube add column version uuid not null default gen_random_uuid();
alter table public.cartera_registros_nube add column version uuid not null default gen_random_uuid();
create schema if not exists private;
create function private.actualizar_version_cartera() returns trigger
  language plpgsql set search_path = '' as $$
begin
  new.version := pg_catalog.gen_random_uuid();
  new.actualizado_en := pg_catalog.now();
  return new;
end;
$$;
create trigger cartera_proceso_version before update on public.cartera_procesos_nube
  for each row execute function private.actualizar_version_cartera();
create trigger cartera_registro_version before update on public.cartera_registros_nube
  for each row execute function private.actualizar_version_cartera();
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
