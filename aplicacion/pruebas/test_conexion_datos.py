import sqlite3
import tempfile
import unittest
from pathlib import Path
from base_datos.conexion import conectar_sqlite


class ConexionDatosTest(unittest.TestCase):
    def test_claves_foraneas_y_cierre(self):
        with tempfile.TemporaryDirectory() as carpeta:
            with conectar_sqlite(Path(carpeta) / 'prueba.sqlite3') as conexion:
                self.assertEqual(conexion.execute('PRAGMA foreign_keys').fetchone()[0], 1)
                conexion.execute('CREATE TABLE padre (id INTEGER PRIMARY KEY)')
                conexion.execute('CREATE TABLE hijo (padre INTEGER REFERENCES padre(id))')
                with self.assertRaises(sqlite3.IntegrityError):
                    conexion.execute('INSERT INTO hijo VALUES (999)')
            with self.assertRaises(sqlite3.ProgrammingError):
                conexion.execute('SELECT 1')
