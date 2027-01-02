-- Entorno de prueba: la referencia compuesta impide asociar RFI a iniciativas
-- de otra cuenta, incluso si se manipula la solicitud fuera de la interfaz.
alter table public.iniciativas_prueba
  add constraint iniciativas_prueba_id_owner_unique unique (id, owner_id);

create table public.rfi_prueba (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid(),
  iniciativa_id bigint not null,
  identificador text not null check (length(trim(identificador)) between 1 and 120),
  estado text not null check (estado in ('en preparación', 'publicada', 'cerrada')),
  descripcion text not null default '' check (length(descripcion) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (iniciativa_id, owner_id)
    references public.iniciativas_prueba (id, owner_id)
);
create index rfi_prueba_owner_iniciativa_idx on public.rfi_prueba (owner_id, iniciativa_id);
alter table public.rfi_prueba enable row level security;
create policy rfi_prueba_select on public.rfi_prueba for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy rfi_prueba_insert on public.rfi_prueba for insert to authenticated
  with check ((select auth.uid()) = owner_id);
grant select, insert on public.rfi_prueba to authenticated;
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
