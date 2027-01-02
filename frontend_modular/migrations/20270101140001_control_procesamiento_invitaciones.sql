-- Estado durable interno; no habilita la creación de cuentas por sí solo.
create table public.procesamiento_invitaciones (
  solicitud_id bigint primary key references public.solicitudes_invitacion(id),
  estado text not null check (estado in ('reservada','cuenta_registrada','perfil_asignado','verificacion_solicitada','revision_manual')),
  user_id text,
  motivo text,
  actualizado_en timestamptz not null default now()
);
alter table public.procesamiento_invitaciones enable row level security;
-- Sin grants ni políticas para anon/authenticated. Solo un servidor autorizado
-- debe realizar la transición, sin exponer credenciales o claves temporales.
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
