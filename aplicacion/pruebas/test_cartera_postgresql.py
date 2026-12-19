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
