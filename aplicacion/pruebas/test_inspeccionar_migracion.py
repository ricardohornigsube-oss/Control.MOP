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

    def test_detecta_cambio_de_contenido_con_igual_conteo(self):
        with tempfile.TemporaryDirectory() as carpeta:
            origen=Path(carpeta)/'origen.sqlite3'; copia=Path(carpeta)/'copia.sqlite3'
            anterior=server.DATABASE
            try:
                server.DATABASE=origen; server.initialise()
                with server.connect() as db:
                    db.execute("INSERT INTO services(name) VALUES('Servicio ficticio')")
                    db.commit()
                    with closing(sqlite3.connect(copia)) as destino: db.backup(destino)
                with closing(sqlite3.connect(copia)) as db:
                    db.execute("UPDATE services SET name='Otro servicio'"); db.commit()
                resultado=comparar(inspeccionar(origen),inspeccionar(copia))
                self.assertTrue(resultado['conteos_iguales'])
                self.assertTrue(resultado['totales_iguales'])
                self.assertFalse(resultado['contenido_igual'])
            finally:
                server.DATABASE=anterior

    def test_detecta_cambio_de_archivo_binario(self):
        with tempfile.TemporaryDirectory() as carpeta:
            origen=Path(carpeta)/'origen.sqlite3'; copia=Path(carpeta)/'copia.sqlite3'
            anterior=server.DATABASE
            try:
                server.DATABASE=origen; server.initialise()
                with server.connect() as db:
                    db.execute("INSERT INTO users(id,username,password_hash,role) VALUES(1,'qa','ficticio','admin')")
                    db.execute("INSERT INTO services(id,name) VALUES(1,'Ficticio')")
                    db.execute("INSERT INTO processes(id,service_id,name,stage) VALUES('P-1',1,'Proceso','Idea')")
                    db.execute("INSERT INTO review_versions(id,process_id,category,version,description,created_by) VALUES(1,'P-1','rfi',1,'Prueba',1)")
                    db.execute("INSERT INTO review_attachments(version_id,filename,content,sha256,created_by) VALUES(1,'prueba.pdf',?,'hash',1)",(b'archivo uno',))
                    db.commit()
                    with closing(sqlite3.connect(copia)) as destino: db.backup(destino)
                with closing(sqlite3.connect(copia)) as db:
                    db.execute('UPDATE review_attachments SET content=?',(b'archivo dos',)); db.commit()
                resultado=comparar(inspeccionar(origen),inspeccionar(copia))
                self.assertTrue(resultado['conteos_iguales'])
                self.assertFalse(resultado['contenido_igual'])
            finally:
                server.DATABASE=anterior
