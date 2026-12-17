import sqlite3
import tempfile
import unittest
from pathlib import Path
from contextlib import closing
from herramientas.respaldar_sqlite import respaldar


class RespaldoSqliteTest(unittest.TestCase):
    def test_copia_y_rechaza_sobrescribir(self):
        with tempfile.TemporaryDirectory() as carpeta:
            origen=Path(carpeta)/'origen.sqlite3'; destino=Path(carpeta)/'copia.sqlite3'
            with closing(sqlite3.connect(origen)) as db:
                db.execute('CREATE TABLE datos(id INTEGER PRIMARY KEY, valor TEXT)')
                db.execute("INSERT INTO datos VALUES(1,'ficticio')"); db.commit()
            respaldar(origen,destino)
            with closing(sqlite3.connect(destino)) as copia:
                self.assertEqual(copia.execute('SELECT valor FROM datos').fetchone()[0],'ficticio')
            with self.assertRaises(FileExistsError): respaldar(origen,destino)
            with self.assertRaises(FileExistsError): respaldar(origen,origen)
            with closing(sqlite3.connect(origen)) as db:
                self.assertEqual(db.execute('SELECT count(*) FROM datos').fetchone()[0],1)

    def test_rechaza_origen_inexistente(self):
        with tempfile.TemporaryDirectory() as carpeta:
            with self.assertRaises(FileNotFoundError): respaldar(Path(carpeta)/'no-existe',Path(carpeta)/'copia')

    def test_rechaza_base_con_referencias_rotas(self):
        with tempfile.TemporaryDirectory() as carpeta:
            origen=Path(carpeta)/'origen.sqlite3'; destino=Path(carpeta)/'copia.sqlite3'
            with closing(sqlite3.connect(origen)) as db:
                db.execute('CREATE TABLE padre(id INTEGER PRIMARY KEY)')
                db.execute('CREATE TABLE hijo(padre INTEGER REFERENCES padre(id))')
                db.execute('INSERT INTO hijo VALUES(999)'); db.commit()
            with self.assertRaises(ValueError): respaldar(origen,destino)
            with closing(sqlite3.connect(origen)) as db:
                self.assertEqual(db.execute('SELECT count(*) FROM hijo').fetchone()[0],1)
