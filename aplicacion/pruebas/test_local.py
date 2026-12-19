import json
import base64
from contextlib import closing
import tempfile
import threading
import unittest
from datetime import date
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from dominio.limite_acceso import LimiteAcceso

class TestLocal(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.base_anterior=server.DATABASE
        cls.limite_anterior=server.LIMITE_LOGIN
        # La suite realiza muchos inicios de sesión ficticios desde la misma IP.
        # Aislar el limitador evita contaminar otras pruebas sin cambiar producción.
        server.LIMITE_LOGIN=LimiteAcceso(maximo=10000,ventana=60)
        server.DATABASE=Path(cls.tmp.name)/'test.sqlite3'
        server.initialise()
        with server.connect() as db:
            db.execute('INSERT INTO users(username,password_hash,role) VALUES(?,?,?)',('editor',server.password_hash('clave-prueba-123'),'editor'))
            db.execute('INSERT INTO users(username,password_hash,role) VALUES(?,?,?)',('admin-test',server.password_hash('clave-prueba-123'),'admin'))
        cls.http=ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True);cls.thread.start()
        cls.base=f'http://127.0.0.1:{cls.http.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown();cls.http.server_close();cls.thread.join()
        server.DATABASE=cls.base_anterior
        server.LIMITE_LOGIN=cls.limite_anterior
        cls.tmp.cleanup()

    def request(self,method,path,data=None,cookie=None,origin=True):
        headers={}
        if origin: headers['Origin']='http://127.0.0.1:8765'
        if cookie: headers['Cookie']=cookie
        body=None if data is None else json.dumps(data).encode()
        if body is not None: headers['Content-Type']='application/json'
        request=urllib.request.Request(self.base+path,data=body,headers=headers,method=method)
        try:
            with urllib.request.urlopen(request) as response:
                return response.status,json.loads(response.read()),response.headers
        except urllib.error.HTTPError as error:
            with error:
                return error.code,json.loads(error.read()),error.headers

    def test_auth_and_integrity(self):
        self.assertEqual(self.request('GET','/api/processes')[0],401)
        self.assertEqual(self.request('GET','/api/process-stages')[0],401)
        self.assertEqual(self.request('POST','/api/login',{'username':'editor','password':'wrong'})[0],401)
        status,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        self.assertEqual(status,200);cookie=headers['Set-Cookie'].split(';')[0]
        estado, catalogo, _=self.request('GET','/api/process-stages',cookie=cookie)
        self.assertEqual(estado,200)
        self.assertEqual(catalogo['stages'],list(server.PROCESS_STAGES))
        status,fibra,_=self.request('POST','/api/services',{'name':'Fibra óptica'},cookie)
        self.assertEqual(status,201)
        status,licencias,_=self.request('POST','/api/services',{'name':'Licencias'},cookie)
        self.assertEqual(status,201)
        self.assertEqual(self.request('POST','/api/services',{'name':'fibra óptica'},cookie)[0],409)
        payload={'id':'QA-001','name':'Internet ficticio','service_id':fibra['id'],'stage':'Idea','rfi_id':'RFI-1','tender_id':'LIC-1'}
        self.assertEqual(self.request('POST','/api/processes',payload,cookie,False)[0],403)
        self.assertEqual(self.request('POST','/api/processes',payload,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/process-stage',{'process_id':'QA-001','stage':'Redacción RFI'},cookie)[0],200)
        self.assertEqual(self.request('POST','/api/process-stage',{'process_id':'QA-001','stage':'Publicación RFI registrada'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/process-stage',{'process_id':'INEXISTENTE','stage':'Redacción RFI'},cookie)[0],404)
        self.assertEqual(self.request('POST','/api/processes',payload,cookie)[0],409)
        invalid={**payload,'id':'QA-002','tender_id':'RFI-1'}
        self.assertEqual(self.request('POST','/api/processes',invalid,cookie)[0],400)
        self.assertEqual(self.request('POST','/api/processes',{**payload,'id':'QA-PUBLICA','stage':'Publicación licitación registrada'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/processes',{**payload,'id':'QA-DUP'},cookie)[0],409)
        self.assertEqual(self.request('POST','/api/processes',{**payload,'id':'QA-003','name':'Renovación fibra','rfi_id':'RFI-3','tender_id':'LIC-3'},cookie)[0],201)
        self.assertEqual(self.request('POST','/api/processes',{**payload,'id':'QA-004','name':'Licencias','service_id':licencias['id'],'rfi_id':'RFI-4','tender_id':'LIC-4'},cookie)[0],201)
        status,body,_=self.request('GET','/api/processes',cookie=cookie)
        self.assertEqual(status,200);self.assertEqual(len(body['processes']),3)
        self.assertEqual(len([p for p in body['processes'] if p['service_id']==fibra['id']]),2)
        self.assertEqual(len([p for p in body['processes'] if p['service_id']==licencias['id']]),1)
        no_tender={**payload,'id':'QA-SIN-LIC','name':'Sin licitación','rfi_id':'RFI-SIN-LIC','tender_id':''}
        self.assertEqual(self.request('POST','/api/processes',no_tender,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/contracts',{'process_id':'QA-SIN-LIC','reference':'SIN-LIC','start_date':'2026-01-01','months':12,'initial_amount':100},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/processes',{**payload,'id':'QA-X','service_id':licencias['id'],'predecessor_id':'QA-001','rfi_id':'RFI-X','tender_id':'LIC-X'},cookie)[0],400)
        record={'process_id':'QA-001','category':'rfi','kind':'Consulta','description':'Prueba ficticia','event_date':'2026-01-01'}
        self.assertEqual(self.request('POST','/api/records',record,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/records',{**record,'process_id':'INEXISTENTE'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/records',{**record,'category':'invalida'},cookie)[0],400)
        status,body,_=self.request('GET','/api/records?process=QA-001',cookie=cookie)
        self.assertEqual(status,200);self.assertEqual(len(body['records']),1)
        self.assertEqual(len(self.request('GET','/api/records?process=QA-003',cookie=cookie)[1]['records']),0)
        self.assertEqual(len(self.request('GET','/api/records?process=QA-004',cookie=cookie)[1]['records']),0)
        contract={'process_id':'QA-001','reference':'CT-1','provider':'Proveedor ficticio','start_date':'2026-01-31','months':12,'initial_amount':1201}
        self.assertEqual(self.request('POST','/api/contracts',contract,cookie)[0],201)
        status,body,_=self.request('GET','/api/contracts?process=QA-001',cookie=cookie)
        self.assertEqual(status,200); c=body['contracts'][0];self.assertEqual(len(c['installments']),12)
        self.assertEqual(sum(x['planned_amount'] for x in c['installments']),1201)
        self.assertEqual(c['installments'][1]['due_date'],'2026-02-28')
        self.assertEqual(self.request('GET','/api/contracts?process=QA-003',cookie=cookie)[1]['contracts'],[])
        entry={'contract_id':c['id'],'entry_type':'hito','subject':'Inicio ficticio','details':'Seguimiento de prueba','due_date':'2026-02-01'}
        self.assertEqual(self.request('POST','/api/contract-journal',entry,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/contract-journal',{**entry,'contract_id':9999},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/contract-journal',{**entry,'entry_type':'no_valido'},cookie)[0],400)
        journal=self.request('GET','/api/contracts?process=QA-001',cookie=cookie)[1]['contracts'][0]['journal']
        self.assertEqual(len(journal),1);self.assertEqual(journal[0]['author'],'editor')
        iid=c['installments'][0]['id']
        status,invoice,_=self.request('POST','/api/financial-movements',{'installment_id':iid,'type':'factura','amount':100,'reference':'F-1'},cookie)
        self.assertEqual(status,201)
        self.assertEqual(self.request('POST','/api/financial-movements',{'installment_id':iid,'type':'pago','amount':101,'reference':'P-invalid','source_id':invoice['id']},cookie)[0],400)
        status,payment,_=self.request('POST','/api/financial-movements',{'installment_id':iid,'type':'pago','amount':40,'reference':'P-1','source_id':invoice['id']},cookie)
        self.assertEqual(status,201)
        self.assertEqual(self.request('POST','/api/financial-movements',{'installment_id':iid,'type':'reverso','amount':41,'reference':'R-invalid','source_id':payment['id']},cookie)[0],400)
        q=self.request('GET','/api/contracts?process=QA-001',cookie=cookie)[1]['contracts'][0]['installments'][0]
        self.assertEqual((q['net_invoiced'],q['net_paid'],q['balance']),(100,40,60))
        dashboard=self.request('GET','/api/dashboard',cookie=cookie)[1]
        self.assertEqual((dashboard['processes'],dashboard['contracts'],dashboard['planned']),(4,1,1201))
        self.assertEqual((dashboard['net_invoiced'],dashboard['net_paid'],dashboard['invoice_balance']),(100,40,60))
        finance=self.request('GET',f"/api/financial-dashboard?service={fibra['id']}",cookie=cookie)[1]
        self.assertEqual((len(finance['contracts']),finance['totals']['invoiced'],finance['totals']['paid'],finance['totals']['balance']),(1,100,40,60))
        empty=self.request('GET',f"/api/financial-dashboard?service={licencias['id']}",cookie=cookie)[1]
        self.assertEqual((len(empty['contracts']),empty['totals']['paid']),(0,0))
        self.assertEqual(self.request('GET','/api/financial-dashboard?service=invalido',cookie=cookie)[0],400)
        with server.connect() as db:
            uid=db.execute("SELECT id FROM users WHERE username='editor'").fetchone()['id']
            db.execute("INSERT INTO contracts(process_id,reference,start_date,months,initial_amount,created_by) VALUES('QA-SIN-LIC','ANTIGUO','2026-01-01',12,999,?)",(uid,))
        reviewed=self.request('GET','/api/financial-dashboard',cookie=cookie)[1]
        self.assertEqual(len(reviewed['excluded_missing_tender']),1)
        self.assertEqual(reviewed['totals']['current'],1201)
        self.assertEqual(self.request('GET','/api/dashboard',cookie=cookie)[1]['current_amount'],1201)
        self.assertEqual(self.request('POST','/api/process-tender',{'process_id':'QA-SIN-LIC','tender_id':'RFI-SIN-LIC'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/process-tender',{'process_id':'QA-SIN-LIC','tender_id':'lic-1'},cookie)[0],409)
        self.assertEqual(self.request('POST','/api/process-tender',{'process_id':'QA-SIN-LIC','tender_id':'LIC-LEGADO'},cookie)[0],200)
        corrected=self.request('GET','/api/financial-dashboard',cookie=cookie)[1]
        self.assertEqual(len(corrected['excluded_missing_tender']),0)
        self.assertEqual(corrected['totals']['current'],2200)
        self.assertEqual(self.request('POST','/api/contract-changes',{'contract_id':c['id'],'amount':100,'description':'Propuesta','status':'propuesta'},cookie)[0],201)
        self.assertEqual(self.request('GET','/api/contracts?process=QA-001',cookie=cookie)[1]['contracts'][0]['current_amount'],1201)
        self.assertEqual(self.request('POST','/api/contracts',{**contract,'process_id':'QA-003','reference':'CT-2','months':1,'initial_amount':200},cookie)[0],201)
        iid2=self.request('GET','/api/contracts?process=QA-003',cookie=cookie)[1]['contracts'][0]['installments'][0]['id']
        _,first,_=self.request('POST','/api/financial-movements',{'installment_id':iid2,'type':'factura','amount':100,'reference':'FACT-1'},cookie)
        self.assertEqual(self.request('POST','/api/financial-movements',{'installment_id':iid2,'type':'factura','amount':100,'reference':'FACT-2'},cookie)[0],201)
        self.assertEqual(self.request('POST','/api/financial-movements',{'installment_id':iid2,'type':'pago','amount':100,'reference':'PAGO-1','source_id':first['id']},cookie)[0],201)
        self.assertEqual(self.request('POST','/api/financial-movements',{'installment_id':iid2,'type':'nota_credito','amount':100,'reference':'NC-1','source_id':first['id']},cookie)[0],400)
        movements=self.request('GET','/api/contracts?process=QA-003',cookie=cookie)[1]['contracts'][0]['installments'][0]['movements']
        self.assertEqual(len(movements),3)
        self.assertEqual(self.request('GET','/api/records?process=INEXISTENTE',cookie=cookie)[0],404)
        self.assertEqual(self.request('POST','/api/logout',{},cookie)[0],200)
        self.assertEqual(self.request('GET','/api/processes',cookie=cookie)[0],401)

    def test_nuevo_pago_tras_reverso_y_limites(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,servicio,_=self.request('POST','/api/services',{'name':'Servicio pago reversado ficticio'},cookie)
        proceso={'id':'QA-PAGO-REV','name':'Reverso ficticio','service_id':servicio['id'],'stage':'Idea','rfi_id':'RFI-REV','tender_id':'LIC-REV'}
        self.assertEqual(self.request('POST','/api/processes',proceso,cookie)[0],201)
        contrato={'process_id':proceso['id'],'reference':'CT-REV','start_date':'2026-01-01','months':1,'initial_amount':100}
        self.assertEqual(self.request('POST','/api/contracts',contrato,cookie)[0],201)
        iid=self.request('GET','/api/contracts?process=QA-PAGO-REV',cookie=cookie)[1]['contracts'][0]['installments'][0]['id']
        def movimiento(tipo,monto,ref,origen=None):
            return self.request('POST','/api/financial-movements',{'installment_id':iid,'type':tipo,'amount':monto,'reference':ref,'source_id':origen},cookie)
        _,factura,_=movimiento('factura',100,'F-REV')
        _,pago,_=movimiento('pago',100,'P-REV',factura['id'])
        self.assertEqual(movimiento('reverso',40,'REV-1',pago['id'])[0],201)
        self.assertEqual(movimiento('pago',41,'P-EXCESO',factura['id'])[0],400)
        self.assertEqual(movimiento('pago',40,'P-NUEVO',factura['id'])[0],201)
        self.assertEqual(movimiento('reverso',61,'REV-EXCESO',pago['id'])[0],400)
        cuota=self.request('GET','/api/contracts?process=QA-PAGO-REV',cookie=cookie)[1]['contracts'][0]['installments'][0]
        self.assertEqual((cuota['net_invoiced'],cuota['net_paid'],cuota['balance']),(100,100,0))
        self.assertEqual(len(cuota['movements']),4)

    def test_reducciones_concurrentes_no_dejan_monto_negativo(self):
        from concurrent.futures import ThreadPoolExecutor
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,servicio,_=self.request('POST','/api/services',{'name':'Servicio concurrencia ficticio'},cookie)
        proceso={'id':'QA-CONC','name':'Concurrencia ficticia','service_id':servicio['id'],'stage':'Idea','rfi_id':'RFI-CONC','tender_id':'LIC-CONC'}
        self.assertEqual(self.request('POST','/api/processes',proceso,cookie)[0],201)
        _,contrato,_=self.request('POST','/api/contracts',{'process_id':'QA-CONC','reference':'CT-CONC','start_date':'2026-01-01','months':1,'initial_amount':100},cookie)
        barrera=threading.Barrier(2)
        def reducir(numero):
            barrera.wait()
            return self.request('POST','/api/contract-changes',{'contract_id':contrato['id'],'amount':-80,'description':f'Reducción ficticia {numero}','status':'aprobada'},cookie)[0]
        with ThreadPoolExecutor(max_workers=2) as executor:
            resultados=list(executor.map(reducir,range(2)))
        self.assertEqual(sorted(resultados),[201,400])
        actual=self.request('GET','/api/contracts?process=QA-CONC',cookie=cookie)[1]['contracts'][0]
        self.assertEqual(actual['current_amount'],20)

    def test_versiones_simultaneas_y_permiso_lector(self):
        from concurrent.futures import ThreadPoolExecutor
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        editor=headers['Set-Cookie'].split(';')[0]
        _,servicio,_=self.request('POST','/api/services',{'name':'Versiones concurrentes ficticias'},editor)
        proceso={'id':'QA-VERSION-CONC','name':'Versiones ficticias','service_id':servicio['id'],'stage':'Idea','rfi_id':'RFI-VC','tender_id':'LIC-VC'}
        self.assertEqual(self.request('POST','/api/processes',proceso,editor)[0],201)
        barrera=threading.Barrier(2)
        def crear(numero):
            barrera.wait()
            return self.request('POST','/api/review-version',{'process_id':proceso['id'],'category':'rfi','description':f'Versión ficticia {numero}'},editor)
        with ThreadPoolExecutor(max_workers=2) as executor:
            resultados=list(executor.map(crear,range(2)))
        self.assertEqual([r[0] for r in resultados],[201,201])
        self.assertEqual(sorted(r[1]['version'] for r in resultados),[1,2])
        with server.connect() as db:
            db.execute('INSERT INTO users(username,password_hash,role) VALUES(?,?,?)',('lector-qa',server.password_hash('clave-prueba-123'),'lector'))
        _,_,headers=self.request('POST','/api/login',{'username':'lector-qa','password':'clave-prueba-123'})
        lector=headers['Set-Cookie'].split(';')[0]
        self.assertEqual(self.request('GET','/api/reviews?process=QA-VERSION-CONC',cookie=lector)[0],200)
        self.assertEqual(self.request('POST','/api/review-version',{'process_id':proceso['id'],'category':'rfi','description':'Sin permiso'},lector)[0],403)
        self.assertEqual(self.request('POST','/api/review-observation',{'version_id':resultados[0][1]['id']},lector)[0],403)
        self.assertEqual(self.request('POST','/api/review-attachment',{'version_id':resultados[0][1]['id']},lector)[0],403)

    def test_continuity_calendario(self):
        c={'recurring':1,'end_date':'2028-02-29','lead_months':12}
        self.assertEqual(server.continuity(c,None,date(2027,2,27))['status'],'fuera_ventana')
        self.assertEqual(server.continuity(c,None,date(2027,2,28))['status'],'iniciar_sucesor')
        self.assertEqual(server.continuity(c,'QA-SUC',date(2028,1,1))['status'],'sucesor_registrado')
        self.assertEqual(server.continuity(c,'QA-SUC',date(2028,3,1))['status'],'vencido_con_sucesor')
        self.assertEqual(server.continuity(c,None,date(2028,3,1))['status'],'vencido_sin_sucesor')
        self.assertEqual(server.continuity({'recurring':1,'end_date':'','lead_months':12},None)['status'],'sin_fecha')

    def test_vista_modular_mismo_origen(self):
        self.assertEqual(self.request('GET','/modular/')[0],401)
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        request=urllib.request.Request(self.base+'/modular/',headers={'Cookie':cookie})
        with urllib.request.urlopen(request) as response:
            html=response.read().decode('utf-8')
            self.assertIn('/modular/assets/',html)
            self.assertEqual(response.status,200)
        self.assertEqual(self.request('GET','/modular/assets/../../server.py',cookie=cookie)[0],404)

    def test_z_anticipacion_cero_se_conserva(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,service,_=self.request('POST','/api/services',{'name':'Servicio anticipación cero'},cookie)
        process={'id':'QA-CERO','name':'Control de anticipación','service_id':service['id'],'stage':'Idea','tender_id':'LIC-CERO'}
        self.assertEqual(self.request('POST','/api/processes',process,cookie)[0],201)
        contract={'process_id':'QA-CERO','reference':'CT-CERO','start_date':'2026-01-01','end_date':'2026-12-31','months':12,'initial_amount':1200,'recurring':'si','lead_months':0}
        self.assertEqual(self.request('POST','/api/contracts',contract,cookie)[0],201)
        with server.connect() as db:
            stored=db.execute("SELECT lead_months FROM contracts WHERE reference='CT-CERO'").fetchone()
        self.assertEqual(stored['lead_months'],0)

    def test_zz_revisiones_por_version_y_proceso(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        version={'process_id':'QA-001','category':'rfi','description':'Borrador inicial','reference':'DOC-1'}
        status,first,_=self.request('POST','/api/review-version',version,cookie)
        self.assertEqual((status,first['version']),(201,1))
        status,second,_=self.request('POST','/api/review-version',{**version,'description':'Borrador corregido'},cookie)
        self.assertEqual((status,second['version']),(201,2))
        status,tender,_=self.request('POST','/api/review-version',{**version,'category':'licitacion'},cookie)
        self.assertEqual((status,tender['version']),(201,1))
        observation={'version_id':first['id'],'area':'Tecnica','reviewer':'Revisor ficticio','decision':'observacion','comment':'Precisar alcance'}
        self.assertEqual(self.request('POST','/api/review-observation',observation,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/review-observation',{**observation,'version_id':999999},cookie)[0],400)
        versions=self.request('GET','/api/reviews?process=QA-001',cookie=cookie)[1]['versions']
        self.assertEqual(len(versions),3)
        self.assertEqual(len(next(v for v in versions if v['id']==first['id'])['observations']),1)
        self.assertEqual(len(next(v for v in versions if v['id']==second['id'])['observations']),0)
        self.assertEqual(self.request('GET','/api/reviews?process=QA-003',cookie=cookie)[1]['versions'],[])
        content=b'documento ficticio de prueba'
        payload={'version_id':first['id'],'filename':'rfi.txt','content':base64.b64encode(content).decode()}
        status,attachment,_=self.request('POST','/api/review-attachment',payload,cookie)
        self.assertEqual(status,201)
        self.assertEqual(self.request('POST','/api/review-attachment',{**payload,'filename':'archivo.exe'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/review-attachment',{**payload,'version_id':999999},cookie)[0],400)
        versions=self.request('GET','/api/reviews?process=QA-001',cookie=cookie)[1]['versions']
        self.assertEqual(len(next(v for v in versions if v['id']==first['id'])['attachments']),1)
        self.assertEqual(len(next(v for v in versions if v['id']==second['id'])['attachments']),0)
        request=urllib.request.Request(self.base+'/api/review-attachment/'+str(attachment['id']),headers={'Cookie':cookie})
        with urllib.request.urlopen(request) as response:
            self.assertEqual(response.read(),content)
            self.assertIn('attachment',response.headers['Content-Disposition'])

    def test_zzz_controles_de_avance(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,service,_=self.request('POST','/api/services',{'name':'Servicio controles'},cookie)
        process={'id':'QA-CONTROLES','name':'Proceso controlado','service_id':service['id'],'stage':'Idea / necesidad'}
        self.assertEqual(self.request('POST','/api/processes',{**process,'id':'QA-SALTO','stage':'Operación'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/processes',process,cookie)[0],201)
        advance={'process_id':'QA-CONTROLES','stage':'Consultas y reuniones RFI'}
        self.assertEqual(self.request('POST','/api/process-stage',advance,cookie)[0],409)
        self.assertEqual(self.request('POST','/api/process-rfi',{'process_id':'QA-CONTROLES','rfi_id':'RFI-CONTROL'},cookie)[0],200)
        self.assertEqual(self.request('POST','/api/process-rfi',{'process_id':'QA-CONTROLES','rfi_id':'RFI-1'},cookie)[0],409)
        _,version,_=self.request('POST','/api/review-version',{'process_id':'QA-CONTROLES','category':'rfi','description':'Primera versión'},cookie)
        observation={'version_id':version['id'],'area':'Tecnica','reviewer':'Revisor de prueba','decision':'conforme','comment':'Conforme'}
        self.assertEqual(self.request('POST','/api/review-observation',observation,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/process-stage',advance,cookie)[0],200)
        _,newer,_=self.request('POST','/api/review-version',{'process_id':'QA-CONTROLES','category':'rfi','description':'Nueva versión'},cookie)
        self.assertEqual(self.request('POST','/api/process-stage',{**advance,'stage':'Redacción de bases'},cookie)[0],409)
        self.assertEqual(self.request('POST','/api/review-observation',{**observation,'version_id':newer['id']},cookie)[0],201)
        self.assertEqual(self.request('POST','/api/process-stage',{**advance,'stage':'Redacción de bases'},cookie)[0],200)
        self.assertEqual(self.request('POST','/api/process-stage',{**advance,'stage':'Implementación'},cookie)[0],409)

    def test_zzzz_anos_independientes(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        years={'process_id':'QA-001','rfi_year':'2025','tender_year':'2026'}
        self.assertEqual(self.request('POST','/api/process-years',years,cookie)[0],200)
        self.assertEqual(self.request('POST','/api/process-years',{**years,'rfi_year':'1800'},cookie)[0],400)
        processes=self.request('GET','/api/processes',cookie=cookie)[1]['processes']
        process=next(p for p in processes if p['id']=='QA-001')
        self.assertEqual((process['rfi_year'],process['tender_year']),(2025,2026))
        self.assertEqual(self.request('POST','/api/process-years',{**years,'tender_year':''},cookie)[0],200)
        process=next(p for p in self.request('GET','/api/processes',cookie=cookie)[1]['processes'] if p['id']=='QA-001')
        self.assertIsNone(process['tender_year'])

    def test_zzzzz_edicion_del_proceso(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        update={'process_id':'QA-001','name':'Internet actualizado','responsible':'Encargada QA'}
        self.assertEqual(self.request('POST','/api/process-update',update,cookie)[0],200)
        self.assertEqual(self.request('POST','/api/process-update',{**update,'name':'  '},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/process-update',{**update,'process_id':'INEXISTENTE'},cookie)[0],404)
        processes=self.request('GET','/api/processes',cookie=cookie)[1]['processes']
        item=next(p for p in processes if p['id']=='QA-001')
        self.assertEqual((item['name'],item['responsible']),('Internet actualizado','Encargada QA'))
        self.assertEqual(next(p for p in processes if p['id']=='QA-003')['name'],'Renovación fibra')
        history=self.request('GET','/api/history?process=QA-001',cookie=cookie)[1]['events']
        self.assertTrue(any(event['action']=='actualizar_datos_proceso' and event['author']=='editor' for event in history))
        other=self.request('GET','/api/history?process=QA-003',cookie=cookie)[1]['events']
        self.assertFalse(any(event['action']=='actualizar_datos_proceso' for event in other))
        self.assertEqual(self.request('GET','/api/history?process=INEXISTENTE',cookie=cookie)[0],404)
        events=self.request('GET','/api/calendar',cookie=cookie)[1]['events']
        self.assertTrue(any(e['process_id']=='QA-001' and e['description']=='Prueba ficticia' and e['event_date']=='2026-01-01' for e in events))
        self.assertTrue(any(e['process_id']=='QA-001' and e['kind']=='hito' and e['event_date']=='2026-02-01' for e in events))
        self.assertEqual([e['event_date'] for e in events],sorted(e['event_date'] for e in events))

    def test_zzzzzz_respaldo_local(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        editor=headers['Set-Cookie'].split(';')[0]
        self.assertEqual(self.request('GET','/api/backup',cookie=editor)[0],403)
        _,_,headers=self.request('POST','/api/login',{'username':'admin-test','password':'clave-prueba-123'})
        admin=headers['Set-Cookie'].split(';')[0]
        with server.connect() as original:
            cantidad_original=original.execute('SELECT count(*) FROM processes').fetchone()[0]
        request=urllib.request.Request(self.base+'/api/backup',headers={'Cookie':admin})
        with urllib.request.urlopen(request) as response:
            content=response.read()
            self.assertIn('attachment',response.headers['Content-Disposition'])
        self.assertTrue(content.startswith(b'SQLite format 3\x00'))
        restored=Path(self.tmp.name)/'restauracion_prueba.sqlite3'
        restored.write_bytes(content)
        import sqlite3
        with closing(sqlite3.connect(restored)) as connection:
            self.assertEqual(connection.execute('PRAGMA integrity_check').fetchone()[0],'ok')
            self.assertEqual(connection.execute('SELECT count(*) FROM processes').fetchone()[0],cantidad_original)

    def test_zzzzzzz_ofertas_separadas(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        offer={'process_id':'QA-001','provider':'Proveedor ficticio','reference':'OF-1','amount':1000,'technical_score':87,'comment':'Prueba'}
        status,created,_=self.request('POST','/api/tender-offers',offer,cookie)
        self.assertEqual(status,201)
        self.assertEqual(self.request('POST','/api/tender-offers',offer,cookie)[0],400)
        self.assertEqual(self.request('POST','/api/tender-offers',{**offer,'reference':'OF-2','technical_score':101},cookie)[0],400)
        self.assertEqual(self.request('GET','/api/tender-offers?process=QA-001',cookie=cookie)[1]['offers'][0]['tender_id'],'LIC-1')
        self.assertEqual(self.request('GET','/api/tender-offers?process=QA-003',cookie=cookie)[1]['offers'],[])
        recommendation={'process_id':'QA-001','offer_id':created['id'],'rationale':'Evaluación de prueba'}
        self.assertEqual(self.request('POST','/api/tender-recommendation',recommendation,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/tender-recommendation',{**recommendation,'process_id':'QA-003'},cookie)[0],400)
        self.assertEqual(len(self.request('GET','/api/tender-offers?process=QA-001',cookie=cookie)[1]['recommendations']),1)
        self.assertEqual(self.request('GET','/api/tender-offers?process=QA-003',cookie=cookie)[1]['recommendations'],[])
        self.assertEqual(self.request('POST','/api/process-tender',{'process_id':'QA-001','tender_id':'CAMBIO'},cookie)[0],409)

    def test_zzzzzzzz_consultas_por_etapa(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        q={'process_id':'QA-001','category':'rfi','provider':'Empresa ficticia','question':'¿Cuál es el alcance?','question_date':'2026-04-02'}
        status,created,_=self.request('POST','/api/market-question',q,cookie)
        self.assertEqual(status,201)
        answer={'question_id':created['id'],'answer':'Respuesta de prueba','answered_by':'Equipo técnico','answer_date':'2026-04-03'}
        self.assertEqual(self.request('POST','/api/market-answer',{**answer,'answer_date':'2026-04-01'},cookie)[0],400)
        self.assertEqual(self.request('POST','/api/market-answer',answer,cookie)[0],200)
        self.assertEqual(self.request('POST','/api/market-answer',answer,cookie)[0],409)
        self.assertEqual(len(self.request('GET','/api/market-questions?process=QA-001&category=rfi',cookie=cookie)[1]['questions']),1)
        self.assertEqual(self.request('GET','/api/market-questions?process=QA-001&category=licitacion',cookie=cookie)[1]['questions'],[])
        self.assertEqual(self.request('GET','/api/market-questions?process=QA-003&category=rfi',cookie=cookie)[1]['questions'],[])

    def test_zzzzzzzzz_flujo_integrado(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,service,_=self.request('POST','/api/services',{'name':'Servicio flujo aislado'},cookie)
        process={'id':'QA-FLUJO','name':'Servicio de prueba','service_id':service['id'],'stage':'Idea / necesidad','rfi_id':'RFI-FLUJO','tender_id':'LIC-FLUJO'}
        self.assertEqual(self.request('POST','/api/processes',process,cookie)[0],201)
        for category,areas in [('rfi',['Tecnica']),('licitacion',['Tecnica','Abastecimiento','Juridica'])]:
            _,version,_=self.request('POST','/api/review-version',{'process_id':'QA-FLUJO','category':category,'description':'Versión de prueba'},cookie)
            for area in areas:
                item={'version_id':version['id'],'area':area,'reviewer':'Persona ficticia','decision':'conforme','comment':'Revisión de prueba'}
                self.assertEqual(self.request('POST','/api/review-observation',item,cookie)[0],201)
        self.assertEqual(self.request('POST','/api/process-stage',{'process_id':'QA-FLUJO','stage':'Recepción y apertura de ofertas'},cookie)[0],200)
        _,offer,_=self.request('POST','/api/tender-offers',{'process_id':'QA-FLUJO','provider':'Empresa ficticia','reference':'F-OF','amount':1200},cookie)
        self.assertEqual(self.request('POST','/api/tender-recommendation',{'process_id':'QA-FLUJO','offer_id':offer['id'],'rationale':'Prueba'},cookie)[0],201)
        contract={'process_id':'QA-FLUJO','reference':'F-CT','start_date':'2026-01-01','end_date':'2026-12-31','months':12,'initial_amount':1200,'recurring':'si','lead_months':6}
        self.assertEqual(self.request('POST','/api/contracts',contract,cookie)[0],201)
        c=self.request('GET','/api/contracts?process=QA-FLUJO',cookie=cookie)[1]['contracts'][0]
        _,invoice,_=self.request('POST','/api/financial-movements',{'installment_id':c['installments'][0]['id'],'type':'factura','amount':100,'reference':'F-FAC'},cookie)
        self.assertEqual(self.request('POST','/api/financial-movements',{'installment_id':c['installments'][0]['id'],'type':'pago','amount':50,'reference':'F-PAGO','source_id':invoice['id']},cookie)[0],201)
        self.assertEqual(self.request('POST','/api/process-stage',{'process_id':'QA-FLUJO','stage':'Implementación'},cookie)[0],200)
        self.assertEqual(self.request('POST','/api/processes',{**process,'id':'QA-FLUJO-SUC','rfi_id':'RFI-F-SUC','tender_id':'LIC-F-SUC','predecessor_id':'QA-FLUJO'},cookie)[0],201)
        c=self.request('GET','/api/contracts?process=QA-FLUJO',cookie=cookie)[1]['contracts'][0]
        self.assertEqual(c['continuity']['successor_id'],'QA-FLUJO-SUC')
        self.assertEqual(c['installments'][0]['balance'],50)
        self.assertEqual(self.request('GET','/api/contracts?process=QA-FLUJO-SUC',cookie=cookie)[1]['contracts'],[])

    def test_zzzzzzzzzz_dashboard_filtrado(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        dashboard=self.request('GET','/api/dashboard?rfi_year=2025',cookie=cookie)[1]
        self.assertEqual((dashboard['processes'],dashboard['contracts'],dashboard['planned']),(1,1,1201))
        self.assertEqual(dashboard['scope'],'cartera filtrada')
        empty=self.request('GET','/api/dashboard?rfi_year=1999',cookie=cookie)[1]
        self.assertEqual((empty['processes'],empty['contracts'],empty['planned']),(0,0,0))
        self.assertEqual(self.request('GET','/api/dashboard?rfi_year=no-valido',cookie=cookie)[0],400)
        result=self.request('GET','/api/dashboard?search=QA-FLUJO-SUC',cookie=cookie)[1]
        self.assertEqual((result['processes'],result['contracts']),(1,0))

    def test_zzzzzzzzzzz_mil_procesos_aislados(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        with server.connect() as db:
            service_id=db.execute('INSERT INTO services(name) VALUES(?)',('Carga ficticia de mil procesos',)).lastrowid
            db.executemany('INSERT INTO processes(id,service_id,name,stage,responsible) VALUES(?,?,?,?,?)',
                [(f'QA-CARGA-{n:04}',service_id,f'Proceso ficticio {n}','Idea / necesidad','QA') for n in range(1000)])
        status,data,_=self.request('GET',f'/api/dashboard?service={service_id}',cookie=cookie)
        self.assertEqual(status,200)
        self.assertEqual(data['processes'],1000)
        self.assertEqual(data['contracts'],0)


    def test_zzzzzzzzzzzz_montos_decimales_rechazados(self):
        _,_,headers=self.request('POST','/api/login',{'username':'editor','password':'clave-prueba-123'})
        cookie=headers['Set-Cookie'].split(';')[0]
        _,servicio,_=self.request('POST','/api/services',{'name':'Servicio QA monto exacto'},cookie)
        proceso={'id':'QA-MONTO-EXACTO','name':'Proceso QA','service_id':servicio['id'],'stage':'Idea / necesidad','tender_id':'LIC-MONTO-QA'}
        self.assertEqual(self.request('POST','/api/processes',proceso,cookie)[0],201)
        oferta={'process_id':proceso['id'],'provider':'Empresa QA','reference':'OF-QA','amount':100.9}
        self.assertEqual(self.request('POST','/api/tender-offers',oferta,cookie)[0],400)
        self.assertEqual(self.request('GET','/api/tender-offers?process='+proceso['id'],cookie=cookie)[1]['offers'],[])
        contrato={'process_id':proceso['id'],'reference':'CT-QA','start_date':'2026-01-01','months':1,'initial_amount':100.9}
        self.assertEqual(self.request('POST','/api/contracts',contrato,cookie)[0],400)
        self.assertEqual(self.request('GET','/api/contracts?process='+proceso['id'],cookie=cookie)[1]['contracts'],[])
        contrato['initial_amount']=100
        self.assertEqual(self.request('POST','/api/contracts',contrato,cookie)[0],201)
        creado=self.request('GET','/api/contracts?process='+proceso['id'],cookie=cookie)[1]['contracts'][0]
        movimiento={'installment_id':creado['installments'][0]['id'],'type':'factura','amount':10.9,'reference':'F-QA'}
        self.assertEqual(self.request('POST','/api/financial-movements',movimiento,cookie)[0],400)
        cambio={'contract_id':creado['id'],'description':'Cambio QA','status':'aprobada','amount':-1.5}
        self.assertEqual(self.request('POST','/api/contract-changes',cambio,cookie)[0],400)
        final=self.request('GET','/api/contracts?process='+proceso['id'],cookie=cookie)[1]['contracts'][0]
        self.assertEqual(final['current_amount'],100)
        self.assertEqual(final['installments'][0]['movements'],[])

if __name__=='__main__': unittest.main()
