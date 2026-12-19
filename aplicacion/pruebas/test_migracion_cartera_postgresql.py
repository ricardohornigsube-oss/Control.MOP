"""Pruebas ficticias de migración parcial; solo con PostgreSQL aislado."""
import os
import sqlite3
import unittest
import uuid
from pathlib import Path


@unittest.skipUnless(os.environ.get('MOP_TEST_POSTGRES_DSN'), 'Requiere PostgreSQL de prueba')
class MigracionCarteraTest(unittest.TestCase):
    def setUp(self):
        import psycopg
        from psycopg import sql
        from psycopg.conninfo import make_conninfo
        self.psycopg, self.sql = psycopg, sql
        self.base = os.environ['MOP_TEST_POSTGRES_DSN']
        self.schema = 'qa_migracion_' + uuid.uuid4().hex
        with psycopg.connect(self.base, autocommit=True) as db:
            db.execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(self.schema)))
        self.dsn = make_conninfo(self.base, options='-c search_path=' + self.schema)
        schema_sql = (Path(__file__).resolve().parents[1] / 'base_datos' / 'postgresql' / 'schema_experimental.sql').read_text()
        with psycopg.connect(self.dsn) as db:
            db.execute(schema_sql, prepare=False)
        self.origen = sqlite3.connect(':memory:')
        self.origen.executescript("""
            CREATE TABLE services(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
            CREATE TABLE processes(id TEXT PRIMARY KEY, service_id INTEGER, name TEXT, stage TEXT,
              responsible TEXT, rfi_id TEXT, tender_id TEXT, rfi_year INTEGER, tender_year INTEGER,
              predecessor_id TEXT, updated_at TEXT, version INTEGER);
            INSERT INTO services VALUES(4, 'Fibra QA');
            INSERT INTO processes VALUES('A-SUC',4,'Renovación QA','Idea','QA','RFI-2','LIC-2',2027,2028,'Z-ANT','2026-01-01',2);
            INSERT INTO processes VALUES('Z-ANT',4,'Contrato QA','Idea','QA','RFI-1','LIC-1',2025,2026,NULL,'2026-01-01',1);
        """)

    def tearDown(self):
        self.origen.close()
        with self.psycopg.connect(self.base, autocommit=True) as db:
            db.execute(self.sql.SQL('DROP SCHEMA {} CASCADE').format(self.sql.Identifier(self.schema)))

    def test_migra_y_no_sobrescribe(self):
        from base_datos.postgresql.migrar_cartera_aislada import migrar_cartera_aislada
        self.assertEqual(migrar_cartera_aislada(self.origen, self.dsn), {'servicios':1,'procesos':2})
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT predecessor_id FROM processes WHERE id='A-SUC'").fetchone()[0], 'Z-ANT')
            nuevo = db.execute("INSERT INTO services(name) VALUES('Servicio posterior') RETURNING id").fetchone()[0]
            self.assertGreater(nuevo,4)
        with self.assertRaises(ValueError):
            migrar_cartera_aislada(self.origen, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM processes').fetchone()[0],2)

    def test_relacion_invalida_revierte_la_migracion(self):
        from base_datos.postgresql.migrar_cartera_aislada import migrar_cartera_aislada
        self.origen.execute("UPDATE processes SET predecessor_id='NO-EXISTE' WHERE id='A-SUC'")
        with self.assertRaises(self.psycopg.IntegrityError):
            migrar_cartera_aislada(self.origen, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM services').fetchone()[0],0)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM processes').fetchone()[0],0)
