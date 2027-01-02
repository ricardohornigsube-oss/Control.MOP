-- Lectura de prueba entre cuentas: solo el administrador de la aplicación.
-- No concede inserción, edición ni eliminación sobre registros ajenos.
create policy iniciativas_prueba_admin_select on public.iniciativas_prueba for select to authenticated
  using (exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
create policy rfi_prueba_admin_select on public.rfi_prueba for select to authenticated
  using (exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
create policy licitaciones_prueba_admin_select on public.licitaciones_prueba for select to authenticated
  using (exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
create policy contratos_prueba_admin_select on public.contratos_prueba for select to authenticated
  using (exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
create policy pac_presupuesto_prueba_admin_select on public.pac_presupuesto_prueba for select to authenticated
  using (exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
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
