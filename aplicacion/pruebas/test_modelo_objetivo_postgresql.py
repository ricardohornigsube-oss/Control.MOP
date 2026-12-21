"""Pruebas únicamente en un esquema temporal de PostgreSQL ficticio."""
import os
from pathlib import Path
import unittest
import uuid


@unittest.skipUnless(os.environ.get('MOP_TEST_POSTGRES_DSN'), 'Requiere PostgreSQL de prueba')
class ModeloObjetivoPostgresTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from psycopg import sql
        from psycopg.conninfo import make_conninfo
        cls.psycopg, cls.sql = psycopg, sql
        cls.base = os.environ['MOP_TEST_POSTGRES_DSN']
        cls.schema = 'qa_modelo_' + uuid.uuid4().hex
        with psycopg.connect(cls.base, autocommit=True) as db:
            db.execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(cls.schema)))
        cls.addClassCleanup(cls.borrar_esquema_temporal)
        cls.dsn = make_conninfo(cls.base, options='-c search_path=' + cls.schema)
        ruta = Path(__file__).resolve().parents[1] / 'base_datos/postgresql/001_cartera_objetivo.sql'
        migracion = ruta.read_text(encoding='utf-8')
        with psycopg.connect(cls.dsn) as db:
            db.execute(migracion, prepare=False)
            db.execute(migracion, prepare=False)

    @classmethod
    def borrar_esquema_temporal(cls):
        with cls.psycopg.connect(cls.base, autocommit=True) as db:
            db.execute(cls.sql.SQL('DROP SCHEMA {} CASCADE').format(cls.sql.Identifier(cls.schema)))

    def setUp(self):
        self.db = self.psycopg.connect(self.dsn)
        self.addCleanup(self.db.close)
        self.db.execute("INSERT INTO cartera_servicios VALUES ('S1','Fibra'),('S2','Licencias')")
        self.db.execute("INSERT INTO cartera_iniciativas(id,servicio_id,nombre) VALUES ('I1','S1','Inicio'),('I2','S2','Otro')")
        self.db.execute("INSERT INTO cartera_rfis VALUES ('R1','I1')")
        self.db.execute("INSERT INTO cartera_procedimientos VALUES ('P1','I1','R1','licitacion_publica')")
        self.db.execute("INSERT INTO cartera_contratos VALUES ('C1','P1','CLP',100000,'2026-01-01','2026-12-31')")
        self.db.execute("INSERT INTO cartera_items_contrato VALUES ('T1','C1','Instalación','29.06','CLP',40000)")

    def assert_rechazado(self, consulta):
        with self.assertRaises(self.psycopg.IntegrityError):
            with self.db.transaction():
                self.db.execute(consulta)

    def test_renovacion_solo_del_mismo_servicio(self):
        self.db.execute("INSERT INTO cartera_iniciativas VALUES ('I3','S1','Renovación','I1')")
        self.assert_rechazado("INSERT INTO cartera_iniciativas VALUES ('I4','S2','Inválida','I1')")

    def test_rfi_de_otra_iniciativa(self):
        self.assert_rechazado("INSERT INTO cartera_procedimientos VALUES ('P2','I2','R1','compra_agil')")

    def test_finanzas_origen_y_contrato(self):
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('F1','C1','T1','factura','2026-02-01',1000,'CLP',NULL,NULL)")
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('PG1','C1',NULL,'pago','2026-02-02',500,'CLP','F1','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('RV1','C1',NULL,'reverso','2026-02-03',100,'CLP','F1','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('NC1','C1',NULL,'nota_credito','2026-02-03',100,'USD','F1','factura')")

    def test_presupuesto_item_y_moneda(self):
        self.db.execute("INSERT INTO cartera_presupuestos VALUES ('B1',2026,'29.06','Fiscal','CLP',100000)")
        self.db.execute("INSERT INTO cartera_asignaciones_presupuesto VALUES ('A1','B1','T1','29.06','CLP',40000)")
        self.assert_rechazado("INSERT INTO cartera_asignaciones_presupuesto VALUES ('A2','B1','T1','22','CLP',100)")
        self.assert_rechazado("INSERT INTO cartera_asignaciones_presupuesto VALUES ('A3','B1','T1','29.06','CLP',100)")

    def test_versiones_y_revisiones(self):
        self.db.execute("INSERT INTO cartera_personas VALUES ('U1','Persona QA','Técnica')")
        self.db.execute("INSERT INTO cartera_documentos(id,nombre,procedimiento_id) VALUES ('D1','Bases','P1')")
        self.db.execute("INSERT INTO cartera_versiones_documento VALUES ('V1','D1',1,'2026-02-01','archivo ficticio')")
        self.db.execute("INSERT INTO cartera_revisiones_documento VALUES ('RV1','V1','U1','Técnica','conforme','Comentario QA','2026-02-01')")
        self.assert_rechazado("INSERT INTO cartera_versiones_documento VALUES ('V2','D1',1,'2026-02-02','duplicada')")
        self.assert_rechazado("INSERT INTO cartera_documentos(id,nombre,iniciativa_id,rfi_id) VALUES ('D2','Ambiguo','I1','R1')")
