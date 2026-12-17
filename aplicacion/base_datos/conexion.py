"""Conexión SQLite del entorno de desarrollo; no habilita una base compartida."""
import sqlite3


def validar_motor(motor):
    """Evita iniciar con SQLite cuando se solicita otro motor aún no implementado."""
    if motor.strip().lower() != 'sqlite':
        raise ValueError('Motor no disponible: este servidor de desarrollo solo admite SQLite.')


class ClosingConnection(sqlite3.Connection):
    def __exit__(self, exc_type, exc_value, traceback):
        try:
            return super().__exit__(exc_type, exc_value, traceback)
        finally:
            self.close()


def conectar_sqlite(ruta):
    conexion = sqlite3.connect(ruta, timeout=10, factory=ClosingConnection)
    conexion.row_factory = sqlite3.Row
    conexion.execute('PRAGMA foreign_keys=ON')
    return conexion
