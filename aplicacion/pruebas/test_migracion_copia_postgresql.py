"""Pruebas experimentales de migración con datos ficticios."""
import os
import hashlib
import sqlite3
import tempfile
import unittest
import uuid
from pathlib import Path


@unittest.skipUnless(os.environ.get('MOP_TEST_POSTGRES_DSN'), 'Requiere PostgreSQL de prueba')
class MigracionCopiaTest(unittest.TestCase):
    def setUp(self):
        import psycopg
        from psycopg import sql
        from psycopg.conninfo import make_conninfo
        self.psycopg, self.sql = psycopg, sql
        self.base = os.environ['MOP_TEST_POSTGRES_DSN']
        self.schema = 'qa_copia_' + uuid.uuid4().hex
        with psycopg.connect(self.base, autocommit=True) as db:
            db.execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(self.schema)))
        self.dsn = make_conninfo(self.base, options='-c search_path=' + self.schema)
        root = Path(__file__).resolve().parents[1]
        with psycopg.connect(self.dsn) as db:
            db.execute((root/'base_datos/postgresql/schema_experimental.sql').read_text(), prepare=False)
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name)/'copia-qa.sqlite'
        with sqlite3.connect(self.path) as db:
            db.executescript((root/'base_datos/schema.sql').read_text())
            db.executescript("""
              ALTER TABLE contracts ADD COLUMN end_date TEXT NOT NULL DEFAULT '';
              ALTER TABLE contracts ADD COLUMN recurring INTEGER NOT NULL DEFAULT 0;
              ALTER TABLE contracts ADD COLUMN lead_months INTEGER NOT NULL DEFAULT 12;
              INSERT INTO users(id,username,password_hash,role) VALUES(1,'qa','hash-ficticio','admin');
              INSERT INTO sessions(token_hash,user_id,expires_at) VALUES('sesion-ficticia',1,1);
              INSERT INTO services(id,name) VALUES(4,'Servicio QA');
              INSERT INTO processes(id,service_id,name,stage,rfi_id,tender_id) VALUES('Z-ANT',4,'Fibra','Idea','RFI-QA','LIC-QA');
              INSERT INTO processes(id,service_id,name,stage,predecessor_id) VALUES('A-SUC',4,'Renovación','Idea','Z-ANT');
              INSERT INTO review_versions(id,process_id,category,version,description,created_by) VALUES(3,'Z-ANT','rfi',1,'RFI ficticio',1);
              INSERT INTO review_attachments(id,version_id,filename,content,sha256,created_by) VALUES(5,3,'qa.txt',x'006162ff','hash-ficticio',1);
              INSERT INTO contracts(id,process_id,reference,start_date,months,initial_amount,created_by) VALUES(6,'Z-ANT','CT-QA','2026-01-01',1,10000000000,1);
              INSERT INTO installments(id,contract_id,installment_number,due_date,planned_amount) VALUES(7,6,1,'2026-01-01',10000000000);
              INSERT INTO financial_movements(id,installment_id,type,amount,reference,created_by) VALUES(8,7,'factura',10000000000,'FACT-QA',1);
              INSERT INTO financial_movements(id,installment_id,type,amount,reference,source_id,created_by) VALUES(9,7,'pago',500, 'PAGO-QA',8,1);
              INSERT INTO contract_journal(id,contract_id,entry_type,subject,details,created_by) VALUES(10,6,'hito','Hito QA','Detalle ficticio',1);
            """)
            db.execute("UPDATE review_attachments SET sha256=? WHERE id=5",
                       (hashlib.sha256(bytes([0,97,98,255])).hexdigest(),))

    def tearDown(self):
        self.tmp.cleanup()
        with self.psycopg.connect(self.base, autocommit=True) as db:
            db.execute(self.sql.SQL('DROP SCHEMA {} CASCADE').format(self.sql.Identifier(self.schema)))

    def test_documentos_contratos_movimientos_y_sesiones(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        resultado = migrar_copia_aislada(self.path, self.dsn)
        self.assertEqual(resultado['processes'],2)
        self.assertEqual(resultado['financial_movements'],2)
        self.assertEqual(resultado['review_attachments'],1)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT content FROM review_attachments WHERE id=5").fetchone()[0],bytes([0,97,98,255]))
            self.assertEqual(db.execute("SELECT initial_amount FROM contracts WHERE id=6").fetchone()[0],10_000_000_000)
            self.assertEqual(db.execute("SELECT source_id FROM financial_movements WHERE id=9").fetchone()[0],8)
            self.assertEqual(db.execute("SELECT predecessor_id FROM processes WHERE id='A-SUC'").fetchone()[0],'Z-ANT')
            self.assertEqual(db.execute('SELECT count(*) FROM sessions').fetchone()[0],0)
        with self.assertRaises(ValueError):
            migrar_copia_aislada(self.path, self.dsn)

    def test_esquema_desconocido_no_se_importa(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        with sqlite3.connect(self.path) as db:
            db.execute('CREATE TABLE extra_no_migrada(id INTEGER)')
        with self.assertRaises(ValueError):
            migrar_copia_aislada(self.path, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM services').fetchone()[0],0)

    def test_sucesor_de_otro_servicio_revierte_todo(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        with sqlite3.connect(self.path) as db:
            db.execute("INSERT INTO services(id,name) VALUES(11,'Otro servicio')")
            db.execute("UPDATE processes SET service_id=11 WHERE id='A-SUC'")
        with self.assertRaises(self.psycopg.IntegrityError):
            migrar_copia_aislada(self.path, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM services').fetchone()[0],0)
            self.assertEqual(db.execute('SELECT count(*) FROM review_attachments').fetchone()[0],0)

    def test_veinte_intentos_fallidos_no_dejan_datos_y_luego_se_corrige(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        with sqlite3.connect(self.path) as db:
            db.execute("INSERT INTO services(id,name) VALUES(11,'Otro servicio')")
            db.execute("UPDATE processes SET service_id=11 WHERE id='A-SUC'")
        for intento in range(20):
            with self.subTest(intento=intento+1):
                with self.assertRaises(self.psycopg.IntegrityError):
                    migrar_copia_aislada(self.path, self.dsn)
                with self.psycopg.connect(self.dsn) as db:
                    self.assertEqual(db.execute('SELECT count(*) FROM services').fetchone()[0],0)
                    self.assertEqual(db.execute('SELECT count(*) FROM processes').fetchone()[0],0)
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE processes SET service_id=4 WHERE id='A-SUC'")
        resultado=migrar_copia_aislada(self.path, self.dsn)
        self.assertEqual(resultado['processes'],2)
        self.assertEqual(resultado['review_attachments'],1)

    def test_huella_alterada_se_rechaza_antes_de_copiar(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE review_attachments SET content=? WHERE id=5", (b'alterado',))
        with self.assertRaisesRegex(ValueError, 'huella'):
            migrar_copia_aislada(self.path, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM users').fetchone()[0],0)

    def test_pago_de_cuota_distinta_se_rechaza(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        with sqlite3.connect(self.path) as db:
            db.execute("INSERT INTO installments(id,contract_id,installment_number,due_date,planned_amount) VALUES(12,6,2,'2026-02-01',1000)")
            db.execute("UPDATE financial_movements SET installment_id=12 WHERE id=9")
        with self.assertRaisesRegex(ValueError, 'origen inválido'):
            migrar_copia_aislada(self.path, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM financial_movements').fetchone()[0],0)

    def test_pago_superior_a_factura_se_rechaza(self):
        from base_datos.postgresql.migrar_copia_aislada import migrar_copia_aislada
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE financial_movements SET amount=10000000001 WHERE id=9")
        with self.assertRaisesRegex(ValueError, 'saldo'):
            migrar_copia_aislada(self.path, self.dsn)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM services').fetchone()[0],0)
