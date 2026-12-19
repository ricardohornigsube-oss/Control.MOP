import json
import base64
import tempfile
import threading
import unittest
from pathlib import Path
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import server


class IntegracionesTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.original=server.DATABASE
        server.DATABASE=Path(self.tmp.name)/'aislada.sqlite3'
        server.initialise()
        with server.connect() as db:
            for nombre,rol in [('admin-qa','admin'),('lector-qa','lector')]:
                db.execute('INSERT INTO users(username,password_hash,role) VALUES(?,?,?)',(nombre,server.password_hash('clave ficticia 123'),rol))
        self.http=ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        self.thread=threading.Thread(target=self.http.serve_forever,daemon=True);self.thread.start()
        self.url='http://127.0.0.1:'+str(self.http.server_port)

    def tearDown(self):
        self.http.shutdown();self.http.server_close();self.thread.join()
        server.DATABASE=self.original
        self.tmp.cleanup()

    def request(self,path, data=None, cookie=None):
        headers={}
        if cookie: headers['Cookie']=cookie
        if data is not None: headers.update({'Origin':'http://127.0.0.1:8765','Content-Type':'application/json'})
        request=Request(self.url+path,data=None if data is None else json.dumps(data).encode(),headers=headers)
        try:
            with urlopen(request) as response: return response.status,json.loads(response.read()),response.headers
        except HTTPError as error:
            with error: return error.code,json.loads(error.read()),error.headers

    def test_catalogo_solo_admin_y_cerrado(self):
        self.assertEqual(self.request('/api/integraciones/capacidades')[0],401)
        _,_,headers=self.request('/api/login',{'username':'lector-qa','password':'clave ficticia 123'})
        self.assertEqual(self.request('/api/integraciones/capacidades',cookie=headers['Set-Cookie'].split(';')[0])[0],403)
        _,_,headers=self.request('/api/login',{'username':'admin-qa','password':'clave ficticia 123'})
        status,data,_=self.request('/api/integraciones/capacidades',cookie=headers['Set-Cookie'].split(';')[0])
        self.assertEqual(status,200)
        self.assertFalse(data['acceso_externo'])
        self.assertTrue(all(c['estado']=='pendiente' for c in data['capacidades']))
        self.assertEqual(self.request('/api/integraciones/ejecutar',{},headers['Set-Cookie'].split(';')[0])[0],404)

    def test_rutas_de_licitaciones_exigen_sesion_y_denegan_escritura_a_lector(self):
        self.assertEqual(self.request('/api/market-questions?process=QA&category=rfi')[0],401)
        self.assertEqual(self.request('/api/tender-offers?process=QA')[0],401)
        _,_,headers=self.request('/api/login',{'username':'lector-qa','password':'clave ficticia 123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        for ruta in ('/api/market-question','/api/market-answer','/api/tender-offers','/api/tender-recommendation'):
            with self.subTest(ruta=ruta):
                self.assertEqual(self.request(ruta,{},cookie)[0],403)

    def test_creacion_proceso_revierte_si_falla_auditoria(self):
        _,_,headers=self.request('/api/login',{'username':'admin-qa','password':'clave ficticia 123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        status,servicio,_=self.request('/api/services',{'name':'Servicio ficticio QA'},cookie)
        self.assertEqual(status,201)
        with server.connect() as db:
            db.execute("""CREATE TRIGGER fallo_auditoria_qa BEFORE INSERT ON audit_events
                          WHEN NEW.action='crear' BEGIN SELECT RAISE(ABORT,'falla simulada'); END""")
        proceso={'id':'QA-REVERSO','name':'Proceso de prueba','service_id':servicio['id'],'stage':'Idea / necesidad'}
        status,_,_=self.request('/api/processes',proceso,cookie)
        self.assertEqual(status,409)
        with server.connect() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM processes WHERE id='QA-REVERSO'").fetchone()[0],0)

    def test_descarga_rechaza_documento_alterado(self):
        _,_,headers=self.request('/api/login',{'username':'admin-qa','password':'clave ficticia 123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,servicio,_=self.request('/api/services',{'name':'Servicio documental QA'},cookie)
        proceso={'id':'QA-DOC','name':'Proceso ficticio','service_id':servicio['id'],'stage':'Idea / necesidad'}
        self.assertEqual(self.request('/api/processes',proceso,cookie)[0],201)
        estado,version,_=self.request('/api/review-version',{'process_id':'QA-DOC','category':'rfi','description':'Versión QA'},cookie)
        self.assertEqual(estado,201)
        datos={'version_id':version['id'],'filename':'qa.txt','content':base64.b64encode(b'documento ficticio').decode()}
        estado,adjunto,_=self.request('/api/review-attachment',datos,cookie)
        self.assertEqual(estado,201)
        ruta='/api/review-attachment/'+str(adjunto['id'])
        consulta=Request(self.url+ruta,headers={'Cookie':cookie})
        with urlopen(consulta) as respuesta:
            self.assertEqual(respuesta.read(),b'documento ficticio')
        with server.connect() as db:
            db.execute('UPDATE review_attachments SET content=? WHERE id=?',(b'contenido alterado',adjunto['id']))
        estado,cuerpo,_=self.request(ruta,cookie=cookie)
        self.assertEqual(estado,409)
        self.assertIn('integridad',cuerpo['error'])
