"""Repositorio PostgreSQL experimental para ensayos aislados.

No sustituye el servidor SQLite ni implementa autenticación o autorización.
No usar con información real.
"""
import psycopg
from psycopg.rows import dict_row


class CarteraPostgres:
    def __init__(self, dsn):
        if not dsn or not dsn.strip():
            raise ValueError("Se requiere una conexión PostgreSQL explícita")
        self.dsn = dsn

    def crear_servicio_y_proceso(self, nombre_servicio, proceso_id, nombre, etapa):
        valores = (nombre_servicio, proceso_id, nombre, etapa)
        if any(not isinstance(valor, str) or not valor.strip() for valor in valores):
            raise ValueError("Servicio, identificador, nombre y etapa son obligatorios")
        nombre_servicio, proceso_id, nombre, etapa = (valor.strip() for valor in valores)
        # Una única transacción evita dejar un servicio huérfano ante cualquier error.
        with psycopg.connect(self.dsn, row_factory=dict_row) as db:
            servicio = db.execute(
                "INSERT INTO services(name) VALUES (%s) RETURNING id, name",
                (nombre_servicio,),
            ).fetchone()
            proceso = db.execute(
                """INSERT INTO processes(id, service_id, name, stage)
                   VALUES (%s, %s, %s, %s)
                   RETURNING id, service_id, name, stage""",
                (proceso_id, servicio["id"], nombre, etapa),
            ).fetchone()
        return {"servicio": servicio, "proceso": proceso}

    def obtener_proceso(self, proceso_id):
        with psycopg.connect(self.dsn, row_factory=dict_row) as db:
            return db.execute(
                """SELECT p.id, p.service_id, p.name, p.stage, s.name AS service_name
                   FROM processes p JOIN services s ON s.id = p.service_id
                   WHERE p.id = %s""",
                (proceso_id,),
            ).fetchone()

    def crear_proceso(self, servicio_id, proceso_id, nombre, etapa):
        """Vincula un proceso nuevo a un servicio existente en una transacción."""
        if not isinstance(servicio_id, int) or isinstance(servicio_id, bool) or servicio_id < 1:
            raise ValueError("Se requiere un servicio válido")
        if any(not isinstance(valor, str) or not valor.strip() for valor in (proceso_id, nombre, etapa)):
            raise ValueError("Identificador, nombre y etapa son obligatorios")
        with psycopg.connect(self.dsn, row_factory=dict_row) as db:
            servicio = db.execute(
                "SELECT id FROM services WHERE id = %s FOR KEY SHARE", (servicio_id,)
            ).fetchone()
            if servicio is None:
                raise ValueError("El servicio no existe")
            return db.execute(
                """INSERT INTO processes(id, service_id, name, stage)
                   VALUES (%s, %s, %s, %s)
                   RETURNING id, service_id, name, stage""",
                (proceso_id.strip(), servicio_id, nombre.strip(), etapa.strip()),
            ).fetchone()

    def listar_procesos_servicio(self, servicio_id):
        """No mezcla expedientes de servicios diferentes."""
        if not isinstance(servicio_id, int) or isinstance(servicio_id, bool) or servicio_id < 1:
            raise ValueError("Se requiere un servicio válido")
        with psycopg.connect(self.dsn, row_factory=dict_row) as db:
            return db.execute(
                """SELECT id, service_id, name, stage FROM processes
                   WHERE service_id = %s ORDER BY name, id""",
                (servicio_id,),
            ).fetchall()
