"""Prueba aislada del acceso de desarrollo; no acredita seguridad productiva."""
import json
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from dominio.limite_acceso import LimiteAcceso


class PortalLocalTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporal = tempfile.TemporaryDirectory()
        cls.base_anterior, cls.limite_anterior = server.DATABASE, server.LIMITE_LOGIN
        server.DATABASE = Path(cls.temporal.name) / 'prueba.sqlite3'
        server.LIMITE_LOGIN = LimiteAcceso(maximo=100, ventana=60)
        server.initialise()
        with server.connect() as db:
            db.execute('INSERT INTO users(username,password_hash,role) VALUES(?,?,?)',
                       ('usuario-ficticio', server.password_hash('clave-ficticia-123'), 'admin'))
        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        cls.hilo = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.hilo.start()
        cls.url = f'http://127.0.0.1:{cls.http.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown(); cls.http.server_close(); cls.hilo.join()
        server.DATABASE, server.LIMITE_LOGIN = cls.base_anterior, cls.limite_anterior
        cls.temporal.cleanup()

    def peticion(self, ruta, datos=None, cookie=None):
        headers = {'Origin':'http://127.0.0.1:8765'}
        if cookie: headers['Cookie'] = cookie
        body = None if datos is None else json.dumps(datos).encode()
        if body is not None: headers['Content-Type'] = 'application/json'
        solicitud = Request(self.url + ruta, data=body, headers=headers)
        try:
            with urlopen(solicitud) as respuesta:
                return respuesta.status, respuesta.read(), respuesta.headers
        except HTTPError as error:
            with error: return error.code, error.read(), error.headers

    def test_portada_login_y_bloqueo(self):
        self.assertEqual(self.peticion('/portal/')[0], 200)
        self.assertEqual(self.peticion('/portal/acceso.js')[0], 200)
        self.assertEqual(self.peticion('/portal/publico.html')[0], 200)
        self.assertEqual(self.peticion('/portal/acceso.html')[0], 200)
        self.assertEqual(self.peticion('/portal/acceso-publico.js')[0], 200)
        for ruta in ('/privado/', '/privado/usabilidad-cartera.js', '/privado/sesion-local.js', '/api/me'):
            estado, _, _ = self.peticion(ruta)
            self.assertEqual(estado, 401, ruta)
        self.assertEqual(self.peticion('/api/login', {'username':'usuario-ficticio','password':'incorrecta'})[0], 401)
        self.assertEqual(self.peticion('/privado/')[0], 401)
        estado, _, headers = self.peticion('/api/login', {'username':'usuario-ficticio','password':'clave-ficticia-123'})
        self.assertEqual(estado, 200)
        cookie = headers['Set-Cookie'].split(';')[0]
        self.assertIn('HttpOnly', headers['Set-Cookie'])
        estado, contenido, headers = self.peticion('/privado/', cookie=cookie)
        self.assertEqual(estado, 200)
        self.assertIn(b'/privado/sesion-local.js', contenido)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertEqual(self.peticion('/privado/usabilidad-cartera.js?v=26', cookie=cookie)[0], 200)
        self.assertEqual(self.peticion('/privado/archivo-inexistente.js', cookie=cookie)[0], 404)
        self.assertEqual(self.peticion('/api/logout', {}, cookie)[0], 200)
        self.assertEqual(self.peticion('/privado/', cookie=cookie)[0], 401)

    def test_inicio_no_sobrescribe_cuentas(self):
        with self.assertRaises(ValueError): server.inicializar_cuenta_local('usuario-ficticio', 'corta')
        server.inicializar_cuenta_local('otra-cuenta', 'contraseña-ficticia-segura')
        with server.connect() as db:
            usuarios = [x['username'] for x in db.execute('SELECT username FROM users')]
        self.assertEqual(usuarios, ['usuario-ficticio'])


if __name__ == '__main__': unittest.main()
