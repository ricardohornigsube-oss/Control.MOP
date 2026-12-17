import sqlite3
import tempfile
import unittest
from pathlib import Path
from base_datos.conexion import conectar_sqlite, validar_motor
from base_datos.inicializacion import inicializar_sqlite


class ConexionDatosTest(unittest.TestCase):
    def test_motor_no_implementado_no_recurre_a_sqlite(self):
        validar_motor('sqlite')
        with self.assertRaises(ValueError): validar_motor('postgresql')
        with self.assertRaises(ValueError): validar_motor('')

    def test_inicializacion_repetida_no_borra_registros(self):
        esquema=Path(__file__).resolve().parents[1]/'base_datos'/'schema.sql'
        with tempfile.TemporaryDirectory() as carpeta:
            ruta=Path(carpeta)/'prueba.sqlite3'
            conectar=lambda:conectar_sqlite(ruta)
            inicializar_sqlite(conectar,esquema)
            with conectar() as conexion:
                conexion.execute("INSERT INTO services(name) VALUES('Servicio ficticio')")
            inicializar_sqlite(conectar,esquema)
            with conectar() as conexion:
                self.assertEqual(conexion.execute('SELECT count(*) FROM services').fetchone()[0],1)
                self.assertIn('lead_months',{r['name'] for r in conexion.execute('PRAGMA table_info(contracts)')})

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
