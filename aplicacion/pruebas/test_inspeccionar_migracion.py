import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
import server
from herramientas.inspeccionar_migracion import inspeccionar, comparar


class AuditoriaMigracionTest(unittest.TestCase):
    def test_copia_y_diferencia_sin_tocar_origen(self):
        with tempfile.TemporaryDirectory() as carpeta:
            origen=Path(carpeta)/'origen.sqlite3'; copia=Path(carpeta)/'copia.sqlite3'
            anterior=server.DATABASE
            try:
                server.DATABASE=origen;server.initialise()
                with server.connect() as db:
                    db.execute("INSERT INTO services(name) VALUES('Servicio ficticio')")
                    db.commit()
                    with closing(sqlite3.connect(copia)) as destino: db.backup(destino)
                primera=inspeccionar(origen);segunda=inspeccionar(copia)
                self.assertTrue(all(comparar(primera,segunda).values()))
                with closing(sqlite3.connect(copia)) as db:
                    db.execute("INSERT INTO services(name) VALUES('Otro ficticio')");db.commit()
                self.assertFalse(comparar(primera,inspeccionar(copia))['conteos_iguales'])
                self.assertEqual(inspeccionar(origen)['tablas']['services'],1)
            finally:
                server.DATABASE=anterior

    def test_detecta_esquema_incompleto(self):
        with tempfile.TemporaryDirectory() as carpeta:
            archivo=Path(carpeta)/'vacia.sqlite3'
            with closing(sqlite3.connect(archivo)): pass
            resultado=inspeccionar(archivo)
            self.assertIn('processes',resultado['tablas_faltantes'])
            self.assertFalse(comparar(resultado,resultado)['estructuras_completas'])
