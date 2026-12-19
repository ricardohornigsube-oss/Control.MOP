"""Pruebas de PostgreSQL aislado; requieren MOP_TEST_POSTGRES_DSN."""
import os
import unittest
import uuid


@unittest.skipUnless(os.environ.get("MOP_TEST_POSTGRES_DSN"), "Requiere PostgreSQL de prueba")
class CarteraPostgresTest(unittest.TestCase):
    def setUp(self):
        import psycopg
        from base_datos.postgresql.cartera_experimental import CarteraPostgres
        self.psycopg = psycopg
        self.dsn = os.environ["MOP_TEST_POSTGRES_DSN"]
        self.repo = CarteraPostgres(self.dsn)
        self.sufijo = uuid.uuid4().hex

    def test_creacion_y_lectura(self):
        creado = self.repo.crear_servicio_y_proceso(
            "Servicio QA " + self.sufijo, "QA-" + self.sufijo, "Proyecto ficticio", "Idea"
        )
        consultado = self.repo.obtener_proceso(creado["proceso"]["id"])
        self.assertEqual(consultado["service_name"], creado["servicio"]["name"])
        self.assertEqual(consultado["name"], "Proyecto ficticio")
        self.assertIsNone(self.repo.obtener_proceso("inexistente-" + self.sufijo))

    def test_error_revierte_servicio_y_proceso(self):
        proceso_id = "QA-" + self.sufijo
        self.repo.crear_servicio_y_proceso("Servicio original " + self.sufijo, proceso_id, "Uno", "Idea")
        with self.assertRaises(self.psycopg.IntegrityError):
            self.repo.crear_servicio_y_proceso("Servicio revertido " + self.sufijo, proceso_id, "Dos", "Idea")
        with self.psycopg.connect(self.dsn) as db:
            total = db.execute(
                "SELECT count(*) FROM services WHERE name = %s",
                ("Servicio revertido " + self.sufijo,),
            ).fetchone()[0]
        self.assertEqual(total, 0)

    def test_datos_obligatorios(self):
        with self.assertRaises(ValueError):
            self.repo.crear_servicio_y_proceso(" ", "QA", "Proyecto", "Idea")

    def test_procesos_no_se_mezclan_entre_servicios(self):
        a = self.repo.crear_servicio_y_proceso(
            "Fibra QA " + self.sufijo, "FIBRA-" + self.sufijo, "Fibra inicial", "Idea"
        )
        b = self.repo.crear_servicio_y_proceso(
            "Licencias QA " + self.sufijo, "LIC-" + self.sufijo, "Licencias", "Idea"
        )
        nuevo = self.repo.crear_proceso(a["servicio"]["id"], "FIBRA2-" + self.sufijo, "Renovación", "Idea")
        ids_a = {p["id"] for p in self.repo.listar_procesos_servicio(a["servicio"]["id"])}
        ids_b = {p["id"] for p in self.repo.listar_procesos_servicio(b["servicio"]["id"])}
        self.assertEqual(ids_a, {a["proceso"]["id"], nuevo["id"]})
        self.assertEqual(ids_b, {b["proceso"]["id"]})

    def test_no_admite_servicio_inexistente(self):
        with self.assertRaises(ValueError):
            self.repo.crear_proceso(2147483647, "QA-" + self.sufijo, "Sin servicio", "Idea")
        with self.assertRaises(ValueError):
            self.repo.listar_procesos_servicio(True)

    def test_montos_altos_en_contrato_cuota_y_movimiento(self):
        creado = self.repo.crear_servicio_y_proceso(
            "Servicio montos " + self.sufijo, "MONTO-" + self.sufijo, "Contrato ficticio", "Idea"
        )
        monto = 10_000_000_000
        with self.psycopg.connect(self.dsn) as db:
            usuario = db.execute(
                "INSERT INTO users(username,password_hash,role) VALUES (%s,%s,%s) RETURNING id",
                ("qa-" + self.sufijo, "hash-ficticio", "editor"),
            ).fetchone()[0]
            contrato = db.execute(
                """INSERT INTO contracts(process_id,reference,start_date,months,initial_amount,created_by)
                   VALUES (%s,%s,%s,%s,%s,%s) RETURNING id""",
                (creado["proceso"]["id"], "C-" + self.sufijo, "2026-01-01", 12, monto, usuario),
            ).fetchone()[0]
            cuota = db.execute(
                """INSERT INTO installments(contract_id,installment_number,due_date,planned_amount)
                   VALUES (%s,%s,%s,%s) RETURNING id""",
                (contrato, 1, "2026-02-01", monto),
            ).fetchone()[0]
            db.execute(
                """INSERT INTO financial_movements(installment_id,type,amount,reference,created_by)
                   VALUES (%s,%s,%s,%s,%s)""",
                (cuota, "factura", monto, "FA-QA", usuario),
            )
            resultado = db.execute(
                """SELECT c.initial_amount,i.planned_amount,f.amount
                   FROM contracts c JOIN installments i ON i.contract_id=c.id
                   JOIN financial_movements f ON f.installment_id=i.id
                   WHERE c.id=%s""", (contrato,)
            ).fetchone()
        self.assertEqual(resultado, (monto, monto, monto))

    def test_sucesor_debe_ser_del_mismo_servicio(self):
        fibra = self.repo.crear_servicio_y_proceso(
            "Fibra continuidad " + self.sufijo, "F-" + self.sufijo, "Fibra", "Idea"
        )
        licencias = self.repo.crear_servicio_y_proceso(
            "Licencias continuidad " + self.sufijo, "L-" + self.sufijo, "Licencias", "Idea"
        )
        with self.psycopg.connect(self.dsn) as db:
            db.execute(
                """INSERT INTO processes(id,service_id,name,stage,predecessor_id)
                   VALUES (%s,%s,%s,%s,%s)""",
                ("FS-" + self.sufijo, fibra["servicio"]["id"], "Renovación", "Idea", fibra["proceso"]["id"]),
            )
        with self.assertRaises(self.psycopg.IntegrityError):
            with self.psycopg.connect(self.dsn) as db:
                db.execute(
                    """INSERT INTO processes(id,service_id,name,stage,predecessor_id)
                       VALUES (%s,%s,%s,%s,%s)""",
                    ("ERR-" + self.sufijo, licencias["servicio"]["id"], "Inválido", "Idea", fibra["proceso"]["id"]),
                )
        with self.assertRaises(self.psycopg.IntegrityError):
            with self.psycopg.connect(self.dsn) as db:
                db.execute(
                    "UPDATE processes SET service_id=%s WHERE id=%s",
                    (licencias["servicio"]["id"], fibra["proceso"]["id"]),
                )
        self.assertEqual(self.repo.obtener_proceso(fibra["proceso"]["id"])["service_id"], fibra["servicio"]["id"])
