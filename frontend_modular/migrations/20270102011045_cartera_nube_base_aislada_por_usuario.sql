-- cartera nube base aislada por usuario
-- No copia datos locales. Administradores pueden leer todas las columnas,
-- pero no editar registros ajenos. La colaboración entre usuarios está pendiente.
create table public.cartera_procesos_nube (
  owner_id text not null default auth.uid(),
  id text not null check (length(trim(id)) between 1 and 200),
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and datos ? 'id' and jsonb_typeof(datos->'id') = 'string' and datos->>'id' = id),
  actualizado_en timestamptz not null default now(),
  primary key (owner_id, id)
);
create table public.cartera_registros_nube (
  owner_id text not null default auth.uid(),
  id text not null check (length(trim(id)) between 1 and 200),
  proceso_id text not null,
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and datos ? 'id' and datos ? 'processId' and jsonb_typeof(datos->'id') = 'string' and jsonb_typeof(datos->'processId') = 'string' and datos->>'id' = id and datos->>'processId' = proceso_id),
  actualizado_en timestamptz not null default now(),
  primary key (owner_id, id),
  foreign key (owner_id, proceso_id) references public.cartera_procesos_nube(owner_id, id) on delete restrict
);
create index cartera_registros_nube_proceso_idx on public.cartera_registros_nube(owner_id, proceso_id);
alter table public.cartera_procesos_nube enable row level security;
alter table public.cartera_registros_nube enable row level security;
create policy cartera_procesos_lectura on public.cartera_procesos_nube for select to authenticated
  using (owner_id = (select auth.uid()) or exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
create policy cartera_procesos_alta on public.cartera_procesos_nube for insert to authenticated with check (owner_id = (select auth.uid()));
create policy cartera_procesos_edicion on public.cartera_procesos_nube for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy cartera_procesos_eliminacion on public.cartera_procesos_nube for delete to authenticated using (owner_id = (select auth.uid()));
create policy cartera_registros_lectura on public.cartera_registros_nube for select to authenticated
  using (owner_id = (select auth.uid()) or exists (select 1 from public.perfiles_cuenta p where p.user_id = (select auth.uid()) and p.perfil = 'administrador'));
create policy cartera_registros_alta on public.cartera_registros_nube for insert to authenticated with check (owner_id = (select auth.uid()));
create policy cartera_registros_edicion on public.cartera_registros_nube for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy cartera_registros_eliminacion on public.cartera_registros_nube for delete to authenticated using (owner_id = (select auth.uid()));
grant select, insert, update, delete on public.cartera_procesos_nube to authenticated;
grant select, insert, update, delete on public.cartera_registros_nube to authenticated;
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
