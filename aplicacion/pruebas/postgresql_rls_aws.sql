-- QA aislado: este archivo se ejecuta exclusivamente contra PostgreSQL temporal.
-- El mecanismo auth.uid se simula; no prueba las sesiones reales de AWS.
\set ON_ERROR_STOP on
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS text LANGUAGE sql STABLE
  AS $$ SELECT current_setting('qa.user_id', true) $$;
GRANT USAGE ON SCHEMA auth TO authenticated, anon;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, anon;

\i frontend_modular/migrations/20261230202109_iniciativas_de_prueba_por_usuario.sql
\i frontend_modular/migrations/20261231121435_permitir_edicion_segura_de_iniciativas_de_prueba.sql
\i frontend_modular/migrations/20261231123304_rfi_de_prueba_vinculado_a_iniciativa.sql
\i frontend_modular/migrations/20261231123722_licitaciones_de_prueba_vinculadas_a_iniciativa.sql
\i frontend_modular/migrations/20261231124156_contratos_de_prueba_vinculados_a_licitacion.sql

SET ROLE authenticated;
SELECT set_config('qa.user_id', 'usuario-qa-a', false);
INSERT INTO public.iniciativas_prueba (nombre, servicio) VALUES ('Iniciativa QA A', 'Servicio QA');
INSERT INTO public.rfi_prueba (iniciativa_id, identificador, estado)
  SELECT id, 'RFI QA A', 'en preparación' FROM public.iniciativas_prueba WHERE nombre = 'Iniciativa QA A';
INSERT INTO public.licitaciones_prueba (iniciativa_id, identificador, estado)
  SELECT id, 'LIC QA A', 'en preparación' FROM public.iniciativas_prueba WHERE nombre = 'Iniciativa QA A';
INSERT INTO public.contratos_prueba (licitacion_id, identificador, proveedor, monto_clp, fecha_inicio, fecha_termino)
  SELECT id, 'CONTRATO QA A', 'Proveedor QA', 1000, '2026-01-01', '2026-12-31'
  FROM public.licitaciones_prueba WHERE identificador = 'LIC QA A';
DO $$ BEGIN
  IF (SELECT count(*) FROM public.iniciativas_prueba) <> 1 OR
     (SELECT count(*) FROM public.rfi_prueba) <> 1 OR
     (SELECT count(*) FROM public.licitaciones_prueba) <> 1 OR
     (SELECT count(*) FROM public.contratos_prueba) <> 1 THEN
    RAISE EXCEPTION 'El usuario A no puede consultar su ciclo de prueba';
  END IF;
END $$;

SELECT set_config('qa.user_id', 'usuario-qa-b', false);
DO $$ DECLARE modificadas integer; BEGIN
  IF EXISTS (SELECT 1 FROM public.iniciativas_prueba) OR
     EXISTS (SELECT 1 FROM public.rfi_prueba) OR
     EXISTS (SELECT 1 FROM public.licitaciones_prueba) OR
     EXISTS (SELECT 1 FROM public.contratos_prueba) THEN
    RAISE EXCEPTION 'El usuario B puede ver datos del usuario A';
  END IF;
  UPDATE public.iniciativas_prueba SET nombre = 'No autorizado' WHERE id = 1;
  GET DIAGNOSTICS modificadas = ROW_COUNT;
  IF modificadas <> 0 THEN RAISE EXCEPTION 'El usuario B puede modificar datos del usuario A'; END IF;
END $$;
DO $$ BEGIN
  BEGIN
    INSERT INTO public.rfi_prueba (owner_id, iniciativa_id, identificador, estado)
      VALUES ('usuario-qa-a', 1, 'RFI no autorizado', 'en preparación');
    RAISE EXCEPTION 'Se aceptó un propietario distinto del usuario B';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.rfi_prueba (iniciativa_id, identificador, estado)
      VALUES (1, 'RFI cruzado', 'en preparación');
    RAISE EXCEPTION 'Se aceptó una iniciativa de otro usuario';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
  BEGIN
    PERFORM id FROM public.contratos_prueba;
    RAISE EXCEPTION 'Una sesión anónima pudo leer contratos';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
\echo 'QA PostgreSQL aislado: políticas y relaciones simuladas verificadas.'
