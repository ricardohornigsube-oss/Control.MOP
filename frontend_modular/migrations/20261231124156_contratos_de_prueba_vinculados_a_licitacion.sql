-- El contrato solo puede vincularse a una licitación de la misma cuenta.
alter table public.licitaciones_prueba
  add constraint licitaciones_prueba_id_owner_unique unique (id, owner_id);
create table public.contratos_prueba (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid(),
  licitacion_id bigint not null,
  identificador text not null check (length(trim(identificador)) between 1 and 120),
  proveedor text not null check (length(trim(proveedor)) between 1 and 200),
  monto_clp bigint not null check (monto_clp between 0 and 9007199254740991),
  fecha_inicio date not null,
  fecha_termino date not null check (fecha_termino >= fecha_inicio),
  created_at timestamptz not null default now(),
  foreign key (licitacion_id, owner_id) references public.licitaciones_prueba (id, owner_id)
);
create index contratos_prueba_owner_licitacion_idx on public.contratos_prueba (owner_id, licitacion_id);
alter table public.contratos_prueba enable row level security;
create policy contratos_prueba_select on public.contratos_prueba for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy contratos_prueba_insert on public.contratos_prueba for insert to authenticated
  with check ((select auth.uid()) = owner_id);
grant select, insert on public.contratos_prueba to authenticated;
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
