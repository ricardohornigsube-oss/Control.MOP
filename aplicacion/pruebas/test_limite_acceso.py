import unittest
import json
import tempfile
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from dominio.limite_acceso import LimiteAcceso
import server


class LimiteAccesoTest(unittest.TestCase):
    def test_limita_y_recupera_al_vencer_la_ventana(self):
        tiempo=[0]
        limite=LimiteAcceso(maximo=2,ventana=60,reloj=lambda:tiempo[0])
        self.assertTrue(limite.permitir('origen-a'))
        self.assertTrue(limite.permitir('origen-a'))
        self.assertFalse(limite.permitir('origen-a'))
        self.assertTrue(limite.permitir('origen-b'))
        tiempo[0]=60
        self.assertTrue(limite.permitir('origen-a'))

    def test_api_rechaza_exceso_sin_afectar_base_existente(self):
        with tempfile.TemporaryDirectory() as directorio:
            anterior_db,anterior_limite=server.DATABASE,server.LIMITE_LOGIN
            server.DATABASE=Path(directorio)/'prueba.sqlite3'
            server.LIMITE_LOGIN=LimiteAcceso(maximo=2,ventana=60)
            server.initialise()
            http=ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
            hilo=threading.Thread(target=http.serve_forever,daemon=True);hilo.start()
            try:
                def intentar():
                    req=Request(f'http://127.0.0.1:{http.server_port}/api/login',data=json.dumps({'username':'ficticio','password':'incorrecta'}).encode(),headers={'Origin':'http://127.0.0.1:8765','Content-Type':'application/json'})
                    try:
                        with urlopen(req) as response:return response.status
                    except HTTPError as error:
                        with error:return error.code
                self.assertEqual([intentar(),intentar(),intentar()],[401,401,429])
            finally:
                http.shutdown();http.server_close();hilo.join()
                server.DATABASE,server.LIMITE_LOGIN=anterior_db,anterior_limite

