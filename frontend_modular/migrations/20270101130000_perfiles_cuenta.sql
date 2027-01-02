-- Preparación de perfiles: no habilita invitaciones ni concede administración.
-- Las altas y cambios deben hacerse mediante un servicio confiable y auditado.
create table public.perfiles_cuenta (
  user_id text primary key,
  perfil text not null check (perfil in ('administrador','gestion','revision','contratos','finanzas','consulta')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.perfiles_cuenta enable row level security;
create policy perfiles_cuenta_lectura_propia on public.perfiles_cuenta
  for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.perfiles_cuenta to authenticated;
-- Sin permisos de escritura para anon o authenticated: no pueden asignarse roles.
