-- Presupuestos de prueba aislados por cuenta. No constituyen autorización oficial.
create table public.pac_presupuesto_prueba (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid(),
  ano integer not null check (ano between 1900 and 2100),
  subtitulo text not null check (length(trim(subtitulo)) between 1 and 40),
  inicial bigint not null check (inicial between 0 and 9007199254740991),
  referencia text not null check (length(trim(referencia)) between 1 and 300),
  created_at timestamptz not null default now()
);
create unique index pac_presupuesto_prueba_unico on public.pac_presupuesto_prueba (owner_id, ano, lower(trim(subtitulo)));
alter table public.pac_presupuesto_prueba enable row level security;
create policy pac_presupuesto_prueba_select on public.pac_presupuesto_prueba for select to authenticated using ((select auth.uid()) = owner_id);
create policy pac_presupuesto_prueba_insert on public.pac_presupuesto_prueba for insert to authenticated with check ((select auth.uid()) = owner_id);
grant select, insert on public.pac_presupuesto_prueba to authenticated;
