-- Solo pruebas aisladas. Ejecutar con search_path exclusivo y explícito.
-- No transforma datos existentes ni conecta el servidor de la aplicación.
CREATE TABLE IF NOT EXISTS cartera_servicios (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  nombre TEXT NOT NULL CHECK (length(btrim(nombre)) > 0)
);

CREATE TABLE IF NOT EXISTS cartera_iniciativas (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  servicio_id TEXT NOT NULL REFERENCES cartera_servicios(id),
  nombre TEXT NOT NULL CHECK (length(btrim(nombre)) > 0),
  predecesora_id TEXT,
  UNIQUE (id, servicio_id),
  FOREIGN KEY (predecesora_id, servicio_id) REFERENCES cartera_iniciativas(id, servicio_id),
  CHECK (predecesora_id IS NULL OR predecesora_id <> id)
);

CREATE TABLE IF NOT EXISTS cartera_rfis (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  iniciativa_id TEXT NOT NULL REFERENCES cartera_iniciativas(id),
  UNIQUE (id, iniciativa_id)
);

CREATE TABLE IF NOT EXISTS cartera_procedimientos (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  iniciativa_id TEXT NOT NULL REFERENCES cartera_iniciativas(id),
  rfi_id TEXT,
  modalidad TEXT NOT NULL CHECK (modalidad IN ('licitacion_publica','licitacion_privada',
    'compra_agil','convenio_marco','trato_directo','otro')),
  FOREIGN KEY (rfi_id, iniciativa_id) REFERENCES cartera_rfis(id, iniciativa_id)
);

CREATE TABLE IF NOT EXISTS cartera_contratos (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  procedimiento_id TEXT NOT NULL REFERENCES cartera_procedimientos(id),
  moneda TEXT NOT NULL CHECK (moneda ~ '^[A-Z]{3}$'),
  monto_original BIGINT NOT NULL CHECK (monto_original >= 0),
  inicio DATE NOT NULL,
  termino DATE NOT NULL CHECK (termino >= inicio),
  UNIQUE (id, moneda)
);

CREATE TABLE IF NOT EXISTS cartera_items_contrato (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  contrato_id TEXT NOT NULL,
  nombre TEXT NOT NULL CHECK (length(btrim(nombre)) > 0),
  subtitulo TEXT NOT NULL CHECK (length(btrim(subtitulo)) > 0),
  moneda TEXT NOT NULL,
  monto BIGINT NOT NULL CHECK (monto >= 0),
  FOREIGN KEY (contrato_id, moneda) REFERENCES cartera_contratos(id, moneda),
  UNIQUE (id, contrato_id),
  UNIQUE (id, subtitulo, moneda)
);

CREATE TABLE IF NOT EXISTS cartera_eventos_financieros (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  contrato_id TEXT NOT NULL,
  item_id TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('recepcion','factura','nota_credito','devengo','pago','reverso')),
  fecha DATE NOT NULL,
  monto BIGINT NOT NULL CHECK (monto >= 0),
  moneda TEXT NOT NULL,
  origen_id TEXT,
  origen_tipo TEXT,
  FOREIGN KEY (contrato_id, moneda) REFERENCES cartera_contratos(id, moneda),
  FOREIGN KEY (item_id, contrato_id) REFERENCES cartera_items_contrato(id, contrato_id),
  UNIQUE (id, contrato_id, tipo),
  FOREIGN KEY (origen_id, contrato_id, origen_tipo)
    REFERENCES cartera_eventos_financieros(id, contrato_id, tipo),
  CHECK ((origen_id IS NULL AND origen_tipo IS NULL AND tipo NOT IN ('nota_credito','reverso'))
     OR (origen_id IS NOT NULL AND origen_tipo IS NOT NULL AND
         ((tipo='nota_credito' AND origen_tipo='factura') OR
          (tipo='pago' AND origen_tipo='factura') OR
          (tipo='reverso' AND origen_tipo='pago'))))
);

CREATE TABLE IF NOT EXISTS cartera_presupuestos (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  ano INTEGER NOT NULL CHECK (ano BETWEEN 1900 AND 2100),
  subtitulo TEXT NOT NULL CHECK (length(btrim(subtitulo)) > 0),
  fuente TEXT NOT NULL CHECK (length(btrim(fuente)) > 0),
  moneda TEXT NOT NULL CHECK (moneda ~ '^[A-Z]{3}$'),
  inicial BIGINT NOT NULL CHECK (inicial >= 0),
  UNIQUE (id, subtitulo, moneda),
  UNIQUE (ano, subtitulo, fuente, moneda)
);

CREATE TABLE IF NOT EXISTS cartera_ajustes_presupuesto (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  presupuesto_id TEXT NOT NULL REFERENCES cartera_presupuestos(id),
  monto BIGINT NOT NULL CHECK (monto <> 0),
  fecha DATE NOT NULL,
  referencia TEXT NOT NULL CHECK (length(btrim(referencia)) > 0)
);

CREATE TABLE IF NOT EXISTS cartera_asignaciones_presupuesto (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  presupuesto_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  subtitulo TEXT NOT NULL,
  moneda TEXT NOT NULL,
  monto BIGINT NOT NULL CHECK (monto >= 0),
  FOREIGN KEY (presupuesto_id, subtitulo, moneda) REFERENCES cartera_presupuestos(id, subtitulo, moneda),
  FOREIGN KEY (item_id, subtitulo, moneda) REFERENCES cartera_items_contrato(id, subtitulo, moneda),
  UNIQUE (presupuesto_id, item_id)
);

CREATE TABLE IF NOT EXISTS cartera_personas (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  nombre TEXT NOT NULL CHECK (length(btrim(nombre)) > 0),
  area TEXT NOT NULL CHECK (length(btrim(area)) > 0)
);

CREATE TABLE IF NOT EXISTS cartera_documentos (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  nombre TEXT NOT NULL CHECK (length(btrim(nombre)) > 0),
  iniciativa_id TEXT REFERENCES cartera_iniciativas(id),
  rfi_id TEXT REFERENCES cartera_rfis(id),
  procedimiento_id TEXT REFERENCES cartera_procedimientos(id),
  contrato_id TEXT REFERENCES cartera_contratos(id),
  CHECK (num_nonnulls(iniciativa_id, rfi_id, procedimiento_id, contrato_id) = 1)
);

CREATE TABLE IF NOT EXISTS cartera_versiones_documento (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  documento_id TEXT NOT NULL REFERENCES cartera_documentos(id),
  numero INTEGER NOT NULL CHECK (numero > 0),
  fecha DATE NOT NULL,
  referencia TEXT NOT NULL CHECK (length(btrim(referencia)) > 0),
  UNIQUE (documento_id, numero)
);

CREATE TABLE IF NOT EXISTS cartera_revisiones_documento (
  id TEXT PRIMARY KEY CHECK (length(btrim(id)) > 0),
  version_id TEXT NOT NULL REFERENCES cartera_versiones_documento(id),
  persona_id TEXT NOT NULL REFERENCES cartera_personas(id),
  area TEXT NOT NULL CHECK (length(btrim(area)) > 0),
  decision TEXT NOT NULL CHECK (decision IN ('pendiente','observada','conforme','rechazada')),
  comentario TEXT NOT NULL CHECK (length(btrim(comentario)) > 0),
  fecha DATE NOT NULL
);
