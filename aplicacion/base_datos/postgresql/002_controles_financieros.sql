-- SOLO PostgreSQL de prueba aislado, después de 001_cartera_objetivo.sql.
-- No ejecutar sobre bases existentes sin migración, respaldo y aprobación.
CREATE INDEX IF NOT EXISTS cartera_eventos_contrato_fecha
  ON cartera_eventos_financieros (contrato_id, fecha, tipo);

CREATE OR REPLACE FUNCTION cartera_evento_antes()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE fecha_origen DATE;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Los eventos financieros son inmutables; registre una corrección o reverso'
      USING ERRCODE = '23514';
  END IF;
  -- Evita evaluar saldos con una instantánea antigua en niveles no probados.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'El registro experimental requiere aislamiento read committed'
      USING ERRCODE = '23514';
  END IF;
  -- Las operaciones sobre un contrato se serializan antes de insertar.
  PERFORM id FROM cartera_contratos WHERE id=NEW.contrato_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contrato inexistente' USING ERRCODE = '23503';
  END IF;
  IF NEW.tipo IN ('pago','nota_credito','reverso') AND NEW.origen_id IS NULL THEN
    RAISE EXCEPTION 'El movimiento requiere documento de origen' USING ERRCODE = '23514';
  END IF;
  IF NEW.origen_id IS NOT NULL THEN
    SELECT fecha INTO fecha_origen FROM cartera_eventos_financieros
      WHERE id=NEW.origen_id AND contrato_id=NEW.contrato_id AND tipo=NEW.origen_tipo;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Documento de origen inexistente o incompatible' USING ERRCODE = '23503';
    END IF;
    IF NEW.fecha < fecha_origen THEN
      RAISE EXCEPTION 'El movimiento es anterior al documento de origen' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION cartera_evento_despues()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM cartera_eventos_financieros r
      JOIN cartera_eventos_financieros p ON p.id=r.origen_id AND p.contrato_id=r.contrato_id
      WHERE r.contrato_id=NEW.contrato_id AND r.tipo='reverso'
      GROUP BY p.id,p.monto HAVING SUM(r.monto::numeric)>p.monto
  ) THEN
    RAISE EXCEPTION 'Los reversos acumulados superan el pago' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    WITH cambios AS (
      SELECT e.origen_id AS factura_id,e.fecha,
             CASE WHEN e.tipo='pago' THEN e.monto::numeric ELSE 0::numeric END AS pago,
             CASE WHEN e.tipo='nota_credito' THEN e.monto::numeric ELSE 0::numeric END AS credito
      FROM cartera_eventos_financieros e
      WHERE e.contrato_id=NEW.contrato_id AND e.tipo IN ('pago','nota_credito')
      UNION ALL
      SELECT p.origen_id,r.fecha,-r.monto::numeric,0::numeric
      FROM cartera_eventos_financieros r
      JOIN cartera_eventos_financieros p ON p.id=r.origen_id AND p.contrato_id=r.contrato_id
      WHERE r.contrato_id=NEW.contrato_id AND r.tipo='reverso'
    ), diarios AS (
      SELECT factura_id,fecha,SUM(pago) pago,SUM(credito) credito
      FROM cambios GROUP BY factura_id,fecha
    ), acumulados AS (
      SELECT factura_id,fecha,
             SUM(pago) OVER (PARTITION BY factura_id ORDER BY fecha) pago,
             SUM(credito) OVER (PARTITION BY factura_id ORDER BY fecha) credito
      FROM diarios
    )
    SELECT 1 FROM acumulados a
      JOIN cartera_eventos_financieros f ON f.id=a.factura_id AND f.contrato_id=NEW.contrato_id
      WHERE a.credito>f.monto OR a.pago<0 OR a.pago>f.monto-a.credito
  ) THEN
    RAISE EXCEPTION 'Los movimientos acumulados exceden el saldo de la factura'
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='cartera_evento_antes_trigger'
                 AND tgrelid='cartera_eventos_financieros'::regclass AND NOT tgisinternal) THEN
    CREATE TRIGGER cartera_evento_antes_trigger
      BEFORE INSERT OR UPDATE OR DELETE ON cartera_eventos_financieros
      FOR EACH ROW EXECUTE FUNCTION cartera_evento_antes();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='cartera_evento_despues_trigger'
                 AND tgrelid='cartera_eventos_financieros'::regclass AND NOT tgisinternal) THEN
    CREATE TRIGGER cartera_evento_despues_trigger
      AFTER INSERT ON cartera_eventos_financieros
      FOR EACH ROW EXECUTE FUNCTION cartera_evento_despues();
  END IF;
END $$;
