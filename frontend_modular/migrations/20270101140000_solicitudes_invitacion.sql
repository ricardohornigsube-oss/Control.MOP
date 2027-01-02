-- Solicitudes pendientes; no crea cuentas ni envía correos por sí sola.
create table public.solicitudes_invitacion (
  id bigint generated always as identity primary key,
  nombre text not null check (length(trim(nombre)) between 1 and 120),
  correo text not null check (length(trim(correo)) between 3 and 254),
  perfil text not null check (perfil in ('gestion','revision','contratos','finanzas','consulta')),
  solicitada_por text not null references public.perfiles_cuenta(user_id),
  estado text not null default 'pendiente' check (estado in ('pendiente','cancelada','completada')),
  creada_en timestamptz not null default now()
);
create unique index solicitudes_invitacion_correo_pendiente
  on public.solicitudes_invitacion (lower(trim(correo))) where estado = 'pendiente';
alter table public.solicitudes_invitacion enable row level security;
-- Sin grants ni políticas para anon/authenticated: solo el servidor autorizado
-- puede procesar solicitudes después de validar sesión y perfil.
