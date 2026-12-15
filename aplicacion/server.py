"""Servidor local de desarrollo. No habilitar en redes ni con datos reales."""
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
import calendar
import base64
import binascii
import tempfile
from datetime import date
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from dominio.continuidad import continuity
from dominio.revisiones import pending_local_reviews

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / 'frontend'
SCHEMA = ROOT / 'base_datos' / 'schema.sql'
DATABASE = ROOT / 'desarrollo_local.sqlite3'
MODULAR_FRONTEND = ROOT.parent / 'frontend_modular' / 'dist'
PROCESS_STAGES = ('Idea / necesidad','Redacción RFI','Validación interna RFI',
                  'Consultas y reuniones RFI','Respuestas y conclusiones RFI',
                  'Redacción de bases','Validación interna de bases',
                  'Consultas y aclaraciones licitación','Recepción y apertura de ofertas',
                  'Evaluación por comisión','Formalización / contrato',
                  'Implementación','Operación','Continuidad','Cierre')

class ClosingConnection(sqlite3.Connection):
    def __exit__(self, exc_type, exc_value, traceback):
        try:
            return super().__exit__(exc_type, exc_value, traceback)
        finally:
            self.close()

def connect():
    db = sqlite3.connect(DATABASE, timeout=10, factory=ClosingConnection)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db

def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), 310000).hex()
    return salt + '$' + derived

def verify(password, encoded):
    try:
        salt, _ = encoded.split('$', 1)
        return hmac.compare_digest(password_hash(password, salt), encoded)
    except (ValueError, TypeError):
        return False

def initialise():
    with connect() as db:
        db.executescript(SCHEMA.read_text(encoding='utf-8'))
        columns={r['name'] for r in db.execute('PRAGMA table_info(contracts)')}
        for name,definition in [('end_date',"TEXT NOT NULL DEFAULT ''"),('recurring',"INTEGER NOT NULL DEFAULT 0"),('lead_months',"INTEGER NOT NULL DEFAULT 12")]:
            if name not in columns:
                db.execute(f'ALTER TABLE contracts ADD COLUMN {name} {definition}')
        columns={r['name'] for r in db.execute('PRAGMA table_info(processes)')}
        for name in ('rfi_year','tender_year'):
            if name not in columns:
                db.execute(f'ALTER TABLE processes ADD COLUMN {name} INTEGER')

class Handler(BaseHTTPRequestHandler):
    def respond(self, code, obj, headers=()):
        payload = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for key, value in headers:
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(payload)

    def body(self):
        length = int(self.headers.get('Content-Length', '0'))
        limit = 7 * 1024 * 1024 if self.path == '/api/review-attachment' else 32768
        if length < 1 or length > limit:
            raise ValueError('Tamaño inválido')
        data = json.loads(self.rfile.read(length))
        if not isinstance(data, dict):
            raise ValueError('Se requiere un objeto')
        return data

    def user(self, db):
        cookie = SimpleCookie()
        try:
            cookie.load(self.headers.get('Cookie', ''))
            token = cookie['mop_dev'].value
        except (KeyError, ValueError):
            return None
        digest = hashlib.sha256(token.encode()).hexdigest()
        return db.execute('SELECT u.id,u.username,u.role FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1', (digest, int(time.time()))).fetchone()

    def do_GET(self):
        if self.path == '/':
            data = (FRONTEND / 'index.html').read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'")
            self.end_headers(); self.wfile.write(data); return
        if self.path in ('/app.js','/app.css'):
            data=(FRONTEND/self.path[1:]).read_bytes(); self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8' if self.path.endswith('.js') else 'text/css; charset=utf-8')
            self.send_header('Cache-Control','no-store')
            self.end_headers(); self.wfile.write(data); return
        with connect() as db:
            user = self.user(db)
            if not user:
                return self.respond(401, {'error':'Sesión requerida'})
            if self.path == '/modular/':
                page=MODULAR_FRONTEND/'index.html'
                if not page.is_file(): return self.respond(404, {'error':'Vista modular no compilada'})
                content=page.read_bytes();self.send_response(200)
                self.send_header('Content-Type','text/html; charset=utf-8')
                self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'")
                self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
                self.end_headers();self.wfile.write(content);return
            if self.path.startswith('/modular/assets/'):
                name=self.path.removeprefix('/modular/assets/')
                if not name or '/' in name or '\\' in name or name.startswith('.') or Path(name).suffix not in ('.js','.css'):
                    return self.respond(404, {'error':'Archivo no encontrado'})
                asset=MODULAR_FRONTEND/'assets'/name
                if not asset.is_file() or asset.is_symlink(): return self.respond(404, {'error':'Archivo no encontrado'})
                content=asset.read_bytes();self.send_response(200)
                self.send_header('Content-Type','text/javascript; charset=utf-8' if name.endswith('.js') else 'text/css; charset=utf-8')
                self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
                self.end_headers();self.wfile.write(content);return
            if self.path == '/api/me':
                return self.respond(200, dict(user))
            if self.path == '/api/backup':
                if user['role'] != 'admin':
                    return self.respond(403, {'error':'Solo administración puede descargar respaldos'})
                # Copia coherente mediante SQLite: no modifica la base activa.
                with tempfile.TemporaryDirectory(prefix='mop-backup-') as directory:
                    target=sqlite3.connect(str(Path(directory)/'backup.sqlite3'))
                    try:
                        db.backup(target)
                        result=target.execute('PRAGMA integrity_check').fetchone()[0]
                    finally:
                        target.close()
                    if result != 'ok': return self.respond(500, {'error':'No se pudo verificar el respaldo'})
                    content=(Path(directory)/'backup.sqlite3').read_bytes()
                self.send_response(200)
                self.send_header('Content-Type','application/octet-stream')
                self.send_header('Content-Disposition','attachment; filename="respaldo-mop-local.sqlite3"')
                self.send_header('Cache-Control','no-store')
                self.send_header('X-Content-Type-Options','nosniff')
                self.end_headers(); self.wfile.write(content); return
            if self.path == '/api/services':
                rows=db.execute('SELECT id,name FROM services ORDER BY name COLLATE NOCASE').fetchall()
                return self.respond(200, {'services':[dict(x) for x in rows]})
            if self.path == '/api/dashboard' or self.path.startswith('/api/dashboard?'):
                from urllib.parse import parse_qs,urlsplit
                params=parse_qs(urlsplit(self.path).query); value=lambda key:params.get(key,[''])[0].strip()
                service=value('service');rfi_year=value('rfi_year');tender_year=value('tender_year');responsible=value('responsible');search=value('search').casefold()
                if any(v and not v.isdigit() for v in (service,rfi_year,tender_year)):
                    return self.respond(400, {'error':'Filtro numérico inválido'})
                candidates=db.execute('SELECT p.*,s.name AS service FROM processes p JOIN services s ON s.id=p.service_id').fetchall()
                processes=[p for p in candidates if (not service or str(p['service_id'])==service) and (not rfi_year or str(p['rfi_year'])==rfi_year) and (not tender_year or str(p['tender_year'])==tender_year) and (not responsible or p['responsible']==responsible) and (not search or any(search in str(p[k] or '').casefold() for k in ('id','name','service','responsible','rfi_id','tender_id')))]
                process_ids=[p['id'] for p in processes];marks=','.join('?' for _ in process_ids) or '?';args=process_ids or ['']
                stages={'rfi':0,'licitacion':0,'contrato':0,'otras':0}
                for process in processes:
                    stage=process['stage'].casefold()
                    key='rfi' if 'rfi' in stage else 'licitacion' if ('licitaci' in stage or 'bases' in stage) else 'contrato' if ('contrato' in stage or 'operaci' in stage or 'implementaci' in stage) else 'otras'
                    stages[key]+=1
                contracts=db.execute(f"SELECT c.* FROM contracts c JOIN processes p ON p.id=c.process_id WHERE length(trim(p.tender_id))>0 AND p.id IN ({marks})",args).fetchall()
                initial=sum(c['initial_amount'] for c in contracts)
                continuity_counts={'iniciar_sucesor':0,'vencido_sin_sucesor':0,'vencido_con_sucesor':0,'sin_fecha':0,'sucesor_registrado':0}
                for contract in contracts:
                    successor=db.execute('SELECT id FROM processes WHERE predecessor_id=? LIMIT 1',(contract['process_id'],)).fetchone()
                    status=continuity(contract,successor['id'] if successor else None)['status']
                    if status in continuity_counts: continuity_counts[status]+=1
                changes=db.execute(f"SELECT COALESCE(SUM(cc.amount),0) FROM contract_changes cc JOIN contracts c ON c.id=cc.contract_id JOIN processes p ON p.id=c.process_id WHERE cc.status='aprobada' AND length(trim(p.tender_id))>0 AND p.id IN ({marks})",args).fetchone()[0]
                planned=db.execute(f'SELECT COALESCE(SUM(i.planned_amount),0) FROM installments i JOIN contracts c ON c.id=i.contract_id JOIN processes p ON p.id=c.process_id WHERE length(trim(p.tender_id))>0 AND p.id IN ({marks})',args).fetchone()[0]
                sums={r['type']:r['total'] for r in db.execute(f'SELECT m.type,SUM(m.amount) AS total FROM financial_movements m JOIN installments i ON i.id=m.installment_id JOIN contracts c ON c.id=i.contract_id JOIN processes p ON p.id=c.process_id WHERE length(trim(p.tender_id))>0 AND p.id IN ({marks}) GROUP BY m.type',args)}
                net_invoiced=sums.get('factura',0)-sums.get('nota_credito',0)
                net_paid=sums.get('pago',0)-sums.get('reverso',0)
                return self.respond(200, {'processes':len(processes),'stages':stages,'contracts':len(contracts),'continuity':continuity_counts,'initial_amount':initial,'current_amount':initial+changes,'planned':planned,'net_invoiced':net_invoiced,'net_paid':net_paid,'invoice_balance':net_invoiced-net_paid,'currency':'CLP','scope':'cartera filtrada' if any((service,rfi_year,tender_year,responsible,search)) else 'toda la cartera','definitions_version':1})
            if self.path == '/api/financial-dashboard' or self.path.startswith('/api/financial-dashboard?'):
                from urllib.parse import parse_qs, urlsplit
                service_filter=parse_qs(urlsplit(self.path).query).get('service',[''])[0]
                if service_filter and not service_filter.isdigit():
                    return self.respond(400, {'error':'Servicio inválido'})
                query='SELECT c.*,p.name AS process_name,p.tender_id,s.name AS service_name FROM contracts c JOIN processes p ON p.id=c.process_id JOIN services s ON s.id=p.service_id WHERE length(trim(p.tender_id))>0'
                args=()
                if service_filter:
                    query+=' AND s.id=?';args=(int(service_filter),)
                query+=' ORDER BY s.name,p.name,c.reference'
                items=[]
                for c in db.execute(query,args).fetchall():
                    change=db.execute("SELECT COALESCE(SUM(amount),0) FROM contract_changes WHERE contract_id=? AND status='aprobada'",(c['id'],)).fetchone()[0]
                    plan=db.execute('SELECT COALESCE(SUM(planned_amount),0) FROM installments WHERE contract_id=?',(c['id'],)).fetchone()[0]
                    sums={r['type']:r['total'] for r in db.execute('SELECT m.type,SUM(m.amount) total FROM financial_movements m JOIN installments i ON i.id=m.installment_id WHERE i.contract_id=? GROUP BY m.type',(c['id'],))}
                    invoiced=sums.get('factura',0)-sums.get('nota_credito',0); paid=sums.get('pago',0)-sums.get('reverso',0)
                    successor=db.execute('SELECT id FROM processes WHERE predecessor_id=? ORDER BY id LIMIT 1',(c['process_id'],)).fetchone()
                    items.append({'contract_id':c['id'],'reference':c['reference'],'provider':c['provider'],'process_id':c['process_id'],'process_name':c['process_name'],'tender_id':c['tender_id'],'service_name':c['service_name'],'initial':c['initial_amount'],'current':c['initial_amount']+change,'planned':plan,'invoiced':invoiced,'paid':paid,'balance':invoiced-paid,'continuity':continuity(c,successor['id'] if successor else None)})
                totals={key:sum(x[key] for x in items) for key in ('initial','current','planned','invoiced','paid','balance')}
                missing_query="SELECT c.id,c.reference,c.process_id FROM contracts c JOIN processes p ON p.id=c.process_id WHERE length(trim(p.tender_id))=0"
                if service_filter: missing_query+=' AND p.service_id=?'
                missing=[dict(x) for x in db.execute(missing_query,args)]
                return self.respond(200,{'contracts':items,'excluded_missing_tender':missing,'totals':totals,'currency':'CLP','scope':'servicio seleccionado' if service_filter else 'toda la cartera','as_of':date.today().isoformat()})
            if self.path == '/api/processes':
                rows = db.execute('SELECT p.*,s.name AS service FROM processes p JOIN services s ON s.id=p.service_id ORDER BY p.updated_at DESC,p.id').fetchall()
                return self.respond(200, {'processes':[dict(x) for x in rows]})
            if self.path.startswith('/api/market-questions?'):
                from urllib.parse import parse_qs, urlsplit
                query=parse_qs(urlsplit(self.path).query);process_id=query.get('process',[''])[0];category=query.get('category',[''])[0]
                if category not in ('rfi','licitacion'): return self.respond(400, {'error':'Etapa inválida'})
                if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone(): return self.respond(404, {'error':'Proceso no encontrado'})
                rows=db.execute('SELECT id,category,question,provider,question_date,answer,answered_by,answer_date,created_at FROM market_questions WHERE process_id=? AND category=? ORDER BY id DESC',(process_id,category)).fetchall()
                return self.respond(200, {'questions':[dict(row) for row in rows]})
            if self.path.startswith('/api/tender-offers?process='):
                from urllib.parse import parse_qs, urlsplit
                process_id=parse_qs(urlsplit(self.path).query).get('process',[''])[0]
                if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
                    return self.respond(404, {'error':'Proceso no encontrado'})
                rows=db.execute('SELECT o.id,o.tender_id,o.provider,o.reference,o.amount,o.technical_score,o.comment,o.created_at,u.username AS author FROM tender_offers o JOIN users u ON u.id=o.created_by WHERE o.process_id=? ORDER BY o.id',(process_id,)).fetchall()
                recommendations=db.execute('SELECT r.id,r.offer_id,r.rationale,r.created_at,u.username AS author,o.provider,o.reference FROM tender_recommendations r JOIN tender_offers o ON o.id=r.offer_id JOIN users u ON u.id=r.created_by WHERE r.process_id=? ORDER BY r.id DESC',(process_id,)).fetchall()
                return self.respond(200, {'offers':[dict(x) for x in rows],'recommendations':[dict(x) for x in recommendations]})
            if self.path == '/api/calendar':
                records=db.execute("SELECT p.id AS process_id,p.name AS process_name,s.name AS service,r.category,r.kind,r.description,r.event_date AS event_date,r.responsible,r.status FROM process_records r JOIN processes p ON p.id=r.process_id JOIN services s ON s.id=p.service_id WHERE r.event_date<>'' ORDER BY r.event_date,p.id,r.id").fetchall()
                journal=db.execute("SELECT p.id AS process_id,p.name AS process_name,s.name AS service,'implementacion' AS category,j.entry_type AS kind,j.subject AS description,j.due_date AS event_date,j.responsible,'' AS status FROM contract_journal j JOIN contracts c ON c.id=j.contract_id JOIN processes p ON p.id=c.process_id JOIN services s ON s.id=p.service_id WHERE j.due_date<>'' ORDER BY j.due_date,p.id,j.id").fetchall()
                events=sorted([dict(x) for x in records]+[dict(x) for x in journal],key=lambda x:(x['event_date'],x['process_id']))
                return self.respond(200, {'events':events,'scope':'registros y anotaciones con fecha','note':'Las fechas de registros no siempre corresponden a vencimientos.'})
            if self.path.startswith('/api/history?process='):
                from urllib.parse import parse_qs, urlsplit
                process_id=parse_qs(urlsplit(self.path).query).get('process',[''])[0]
                if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
                    return self.respond(404, {'error':'Proceso no encontrado'})
                events=db.execute('SELECT a.action,a.event_time,a.details,u.username AS author FROM audit_events a JOIN users u ON u.id=a.user_id WHERE a.entity_id=? ORDER BY a.id DESC LIMIT 100',(process_id,)).fetchall()
                return self.respond(200, {'events':[dict(e) for e in events], 'limit':100})
            if self.path.startswith('/api/reviews?process='):
                from urllib.parse import parse_qs, urlsplit
                process_id=parse_qs(urlsplit(self.path).query).get('process',[''])[0]
                if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
                    return self.respond(404, {'error':'Proceso no encontrado'})
                versions=[]
                for row in db.execute('SELECT v.*,u.username AS author FROM review_versions v JOIN users u ON u.id=v.created_by WHERE v.process_id=? ORDER BY v.id DESC',(process_id,)).fetchall():
                    item=dict(row)
                    item['observations']=[dict(x) for x in db.execute('SELECT o.*,u.username AS author FROM review_observations o JOIN users u ON u.id=o.created_by WHERE o.version_id=? ORDER BY o.id',(row['id'],))]
                    item['attachments']=[dict(x) for x in db.execute('SELECT a.id,a.filename,a.sha256,a.created_at,length(a.content) AS size,u.username AS author FROM review_attachments a JOIN users u ON u.id=a.created_by WHERE a.version_id=? ORDER BY a.id',(row['id'],))]
                    versions.append(item)
                return self.respond(200, {'versions':versions})
            if self.path.startswith('/api/review-attachment/'):
                attachment_id=self.path.removeprefix('/api/review-attachment/')
                if not attachment_id.isdigit(): return self.respond(400, {'error':'Archivo inválido'})
                attachment=db.execute('SELECT content,filename FROM review_attachments WHERE id=?',(int(attachment_id),)).fetchone()
                if not attachment: return self.respond(404, {'error':'Archivo no encontrado'})
                self.send_response(200)
                self.send_header('Content-Type','application/octet-stream')
                suffix=Path(attachment['filename']).suffix.lower()
                self.send_header('Content-Disposition',f'attachment; filename="documento-{attachment_id}{suffix}"')
                self.send_header('X-Content-Type-Options','nosniff')
                self.send_header('Cache-Control','no-store')
                self.end_headers(); self.wfile.write(attachment['content']); return
            if self.path.startswith('/api/records?process='):
                from urllib.parse import parse_qs, urlsplit
                process_id = parse_qs(urlsplit(self.path).query).get('process', [''])[0]
                if not db.execute('SELECT 1 FROM processes WHERE id=?', (process_id,)).fetchone():
                    return self.respond(404, {'error':'Proceso no encontrado'})
                rows = db.execute('SELECT id,process_id,category,kind,description,event_date,responsible,status,created_at FROM process_records WHERE process_id=? ORDER BY event_date DESC,id DESC', (process_id,)).fetchall()
                return self.respond(200, {'records':[dict(x) for x in rows]})
            if self.path.startswith('/api/contracts?process='):
                from urllib.parse import parse_qs, urlsplit
                process_id=parse_qs(urlsplit(self.path).query).get('process',[''])[0]
                if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
                    return self.respond(404, {'error':'Proceso no encontrado'})
                contracts=[]
                for c in db.execute('SELECT * FROM contracts WHERE process_id=? ORDER BY id',(process_id,)).fetchall():
                    item=dict(c)
                    successor=db.execute('SELECT id FROM processes WHERE predecessor_id=? ORDER BY id LIMIT 1',(process_id,)).fetchone()
                    item['continuity']=continuity(c,successor['id'] if successor else None)
                    item['changes']=[dict(x) for x in db.execute('SELECT id,description,amount,status FROM contract_changes WHERE contract_id=?',(c['id'],))]
                    item['journal']=[dict(x) for x in db.execute('SELECT j.id,j.entry_type,j.subject,j.details,j.responsible,j.due_date,j.evidence_ref,j.created_at,u.username AS author FROM contract_journal j JOIN users u ON u.id=j.created_by WHERE j.contract_id=? ORDER BY j.id DESC',(c['id'],))]
                    item['current_amount']=c['initial_amount']+sum(x['amount'] for x in item['changes'] if x['status']=='aprobada')
                    item['installments']=[]
                    for q in db.execute('SELECT id,installment_number,due_date,planned_amount FROM installments WHERE contract_id=? ORDER BY installment_number',(c['id'],)).fetchall():
                        installment=dict(q)
                        installment['movements']=[dict(x) for x in db.execute('SELECT id,type,amount,reference,source_id FROM financial_movements WHERE installment_id=? ORDER BY id',(q['id'],))]
                        m=installment['movements']
                        installment['net_invoiced']=sum(x['amount'] for x in m if x['type']=='factura')-sum(x['amount'] for x in m if x['type']=='nota_credito')
                        installment['net_paid']=sum(x['amount'] for x in m if x['type']=='pago')-sum(x['amount'] for x in m if x['type']=='reverso')
                        installment['balance']=installment['net_invoiced']-installment['net_paid']
                        item['installments'].append(installment)
                    contracts.append(item)
                return self.respond(200, {'contracts':contracts})
        self.respond(404, {'error':'No encontrado'})

    def do_POST(self):
        # Origen verificado incluso en desarrollo para reducir riesgo CSRF.
        if self.headers.get('Origin') != 'http://127.0.0.1:8765':
            return self.respond(403, {'error':'Origen no permitido'})
        try:
            data = self.body()
        except (ValueError, json.JSONDecodeError):
            return self.respond(400, {'error':'Solicitud inválida'})
        with connect() as db:
            if self.path == '/api/login':
                user = db.execute('SELECT * FROM users WHERE username=? AND active=1', (str(data.get('username','')),)).fetchone()
                if not user or not verify(str(data.get('password','')), user['password_hash']):
                    return self.respond(401, {'error':'Credenciales inválidas'})
                token = secrets.token_urlsafe(32)
                db.execute('INSERT INTO sessions VALUES (?,?,?)', (hashlib.sha256(token.encode()).hexdigest(), user['id'], int(time.time())+28800))
                return self.respond(200, {'ok':True}, [('Set-Cookie', f'mop_dev={token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800')])
            user = self.user(db)
            if not user:
                return self.respond(401, {'error':'Sesión requerida'})
            if self.path == '/api/logout':
                cookie=SimpleCookie(); cookie.load(self.headers.get('Cookie',''))
                if 'mop_dev' in cookie:
                    db.execute('DELETE FROM sessions WHERE token_hash=?',(hashlib.sha256(cookie['mop_dev'].value.encode()).hexdigest(),))
                return self.respond(200, {'ok':True}, [('Set-Cookie','mop_dev=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')])
            if self.path == '/api/review-version':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                process_id=str(data.get('process_id','')).strip(); category=str(data.get('category','')).strip()
                description=str(data.get('description','')).strip(); reference=str(data.get('reference','')).strip()
                if category not in ('rfi','licitacion') or not process_id or not description or len(description)>1000 or len(reference)>500:
                    return self.respond(400, {'error':'Complete etapa y descripción válidas'})
                db.execute('BEGIN IMMEDIATE')
                if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
                    return self.respond(404, {'error':'Proceso no encontrado'})
                version=db.execute('SELECT COALESCE(MAX(version),0)+1 FROM review_versions WHERE process_id=? AND category=?',(process_id,category)).fetchone()[0]
                cursor=db.execute('INSERT INTO review_versions(process_id,category,version,description,reference,created_by) VALUES(?,?,?,?,?,?)',(process_id,category,version,description,reference,user['id']))
                db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'crear_version_revision',process_id,json.dumps({'version_id':cursor.lastrowid,'category':category,'version':version},ensure_ascii=False)))
                return self.respond(201, {'id':cursor.lastrowid,'version':version})
            if self.path == '/api/review-observation':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    version_id=int(data['version_id']); area=str(data.get('area','')).strip(); reviewer=str(data.get('reviewer','')).strip()
                    decision=str(data.get('decision','')).strip(); comment=str(data.get('comment','')).strip()
                    if not area or not reviewer or not comment or len(area)>200 or len(reviewer)>200 or len(comment)>4000 or decision not in ('observacion','conforme','rechazo'): raise ValueError()
                    version=db.execute('SELECT process_id FROM review_versions WHERE id=?',(version_id,)).fetchone()
                    if not version: raise ValueError()
                    cursor=db.execute('INSERT INTO review_observations(version_id,area,reviewer,decision,comment,created_by) VALUES(?,?,?,?,?,?)',(version_id,area,reviewer,decision,comment,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_revision',version['process_id'],json.dumps({'version_id':version_id,'observation_id':cursor.lastrowid,'decision':decision},ensure_ascii=False)))
                    return self.respond(201, {'id':cursor.lastrowid})
                except (ValueError,KeyError,TypeError,sqlite3.IntegrityError):
                    db.rollback(); return self.respond(400, {'error':'Revisión inválida o versión inexistente'})
            if self.path == '/api/review-attachment':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    version_id=int(data['version_id']); filename=str(data.get('filename','')).strip()
                    if not filename or len(filename)>200 or '/' in filename or '\\' in filename or any(ord(c)<32 for c in filename): raise ValueError()
                    if Path(filename).suffix.lower() not in ('.pdf','.docx','.xlsx','.txt'): raise ValueError()
                    content=base64.b64decode(str(data.get('content','')),validate=True)
                    if not content or len(content)>5*1024*1024: raise ValueError()
                    version=db.execute('SELECT process_id FROM review_versions WHERE id=?',(version_id,)).fetchone()
                    if not version: raise ValueError()
                    digest=hashlib.sha256(content).hexdigest()
                    cursor=db.execute('INSERT INTO review_attachments(version_id,filename,content,sha256,created_by) VALUES(?,?,?,?,?)',(version_id,filename,content,digest,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'adjuntar_version',version['process_id'],json.dumps({'attachment_id':cursor.lastrowid,'version_id':version_id,'filename':filename,'sha256':digest},ensure_ascii=False)))
                    return self.respond(201, {'id':cursor.lastrowid,'sha256':digest})
                except (ValueError,KeyError,TypeError,binascii.Error,sqlite3.IntegrityError):
                    db.rollback(); return self.respond(400, {'error':'Archivo inválido, demasiado grande o versión inexistente'})
            if self.path == '/api/market-question':
                if user['role'] not in ('admin','editor'): return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    process_id=str(data.get('process_id','')).strip();category=str(data.get('category','')).strip();question=str(data.get('question','')).strip();provider=str(data.get('provider','')).strip();question_date=str(data.get('question_date','')).strip()
                    if category not in ('rfi','licitacion') or not question or not provider or len(question)>4000 or len(provider)>200: raise ValueError()
                    date.fromisoformat(question_date)
                    process=db.execute('SELECT rfi_id,tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
                    if not process or not process['rfi_id' if category=='rfi' else 'tender_id'].strip(): return self.respond(400, {'error':'Registre primero el ID de esta etapa'})
                    cursor=db.execute('INSERT INTO market_questions(process_id,category,question,provider,question_date,created_by) VALUES(?,?,?,?,?,?)',(process_id,category,question,provider,question_date,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_consulta',process_id,json.dumps({'question_id':cursor.lastrowid,'category':category},ensure_ascii=False)))
                    return self.respond(201, {'id':cursor.lastrowid})
                except (ValueError,TypeError,sqlite3.IntegrityError):
                    db.rollback();return self.respond(400, {'error':'Consulta inválida'})
            if self.path == '/api/market-answer':
                if user['role'] not in ('admin','editor'): return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    question_id=int(data['question_id']);answer=str(data.get('answer','')).strip();answered_by=str(data.get('answered_by','')).strip();answer_date=str(data.get('answer_date','')).strip()
                    if not answer or not answered_by or len(answer)>4000 or len(answered_by)>200: raise ValueError()
                    date.fromisoformat(answer_date);db.execute('BEGIN IMMEDIATE')
                    question=db.execute('SELECT process_id,question_date,answer FROM market_questions WHERE id=?',(question_id,)).fetchone()
                    if not question: return self.respond(404, {'error':'Consulta no encontrada'})
                    if answer_date<question['question_date']: return self.respond(400, {'error':'La respuesta no puede ser anterior a la consulta'})
                    if question['answer']: return self.respond(409, {'error':'La respuesta ya fue registrada; cualquier corrección requiere una nueva versión controlada'})
                    db.execute('UPDATE market_questions SET answer=?,answered_by=?,answer_date=? WHERE id=?',(answer,answered_by,answer_date,question_id))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_respuesta',question['process_id'],json.dumps({'question_id':question_id},ensure_ascii=False)))
                    return self.respond(200, {'ok':True})
                except (ValueError,KeyError,TypeError,sqlite3.IntegrityError):
                    db.rollback();return self.respond(400, {'error':'Respuesta inválida'})
            if self.path == '/api/tender-recommendation':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    process_id=str(data.get('process_id','')).strip(); offer_id=int(data['offer_id']); rationale=str(data.get('rationale','')).strip()
                    if not process_id or not rationale or len(rationale)>4000: raise ValueError()
                    db.execute('BEGIN IMMEDIATE')
                    if not db.execute('SELECT 1 FROM tender_offers WHERE id=? AND process_id=?',(offer_id,process_id)).fetchone():
                        return self.respond(400, {'error':'La oferta debe pertenecer al proceso seleccionado'})
                    cursor=db.execute('INSERT INTO tender_recommendations(process_id,offer_id,rationale,created_by) VALUES(?,?,?,?)',(process_id,offer_id,rationale,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'recomendacion_no_oficial',process_id,json.dumps({'recommendation_id':cursor.lastrowid,'offer_id':offer_id},ensure_ascii=False)))
                    return self.respond(201, {'id':cursor.lastrowid})
                except (ValueError,KeyError,TypeError,sqlite3.IntegrityError):
                    db.rollback();return self.respond(400, {'error':'Recomendación inválida'})
            if self.path == '/api/tender-offers':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    process_id=str(data.get('process_id','')).strip();provider=str(data.get('provider','')).strip()
                    reference=str(data.get('reference','')).strip();comment=str(data.get('comment','')).strip()
                    amount=int(data['amount']);raw_score=str(data.get('technical_score','')).strip()
                    score=int(raw_score) if raw_score else None
                    if not process_id or not provider or not reference or len(provider)>200 or len(reference)>200 or len(comment)>2000 or not 0<=amount<=10**15 or (score is not None and not 0<=score<=100): raise ValueError()
                    db.execute('BEGIN IMMEDIATE')
                    process=db.execute('SELECT tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
                    if not process or not process['tender_id'].strip():
                        return self.respond(400, {'error':'Registre primero el identificador de licitación del proceso'})
                    cursor=db.execute('INSERT INTO tender_offers(process_id,tender_id,provider,reference,amount,technical_score,comment,created_by) VALUES(?,?,?,?,?,?,?,?)',(process_id,process['tender_id'],provider,reference,amount,score,comment,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_oferta',process_id,json.dumps({'offer_id':cursor.lastrowid,'reference':reference},ensure_ascii=False)))
                    return self.respond(201, {'id':cursor.lastrowid})
                except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
                    db.rollback();return self.respond(400, {'error':'Oferta inválida o referencia duplicada'})
            if self.path == '/api/processes':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                fields = {k:str(data.get(k,'')).strip() for k in ('id','name','service_id','stage','responsible','rfi_id','tender_id','predecessor_id')}
                if not all(fields[k] for k in ('id','name','service_id','stage')) or any(len(v)>200 for v in fields.values()):
                    return self.respond(400, {'error':'Complete ID, nombre, servicio y etapa (máximo 200 caracteres)'})
                if fields['rfi_id'] and fields['rfi_id'].casefold()==fields['tender_id'].casefold():
                    return self.respond(400, {'error':'Los ID RFI y licitación deben ser distintos'})
                # El flujo de visación por versión aún no existe en esta base.
                # No permitir presentar una publicación como aprobada mediante texto libre.
                if 'publicaci' in fields['stage'].casefold():
                    return self.respond(400, {'error':'No se puede registrar una publicación: faltan revisiones por versión y transición institucional implementadas.'})
                if fields['stage'] not in ('Idea','Idea / necesidad'):
                    return self.respond(400, {'error':'Los procesos nuevos deben comenzar como idea. La migración de procesos históricos requiere un procedimiento separado.'})
                try:
                    db.execute('BEGIN IMMEDIATE')
                    if not fields['service_id'].isdigit() or not db.execute('SELECT 1 FROM services WHERE id=?',(int(fields['service_id']),)).fetchone():
                        return self.respond(400, {'error':'Seleccione un servicio existente'})
                    for column in ('rfi_id','tender_id'):
                        if fields[column] and db.execute(f'SELECT 1 FROM processes WHERE lower(trim({column}))=lower(?)',(fields[column],)).fetchone():
                            return self.respond(409, {'error':'El identificador de '+('RFI' if column=='rfi_id' else 'licitación')+' ya está asociado a otro proceso; revise los registros existentes.'})
                    if fields['predecessor_id'] and not db.execute('SELECT 1 FROM processes WHERE id=? AND service_id=?',(fields['predecessor_id'],int(fields['service_id']))).fetchone():
                        return self.respond(400, {'error':'El predecesor debe existir y pertenecer al mismo servicio'})
                    db.execute('INSERT INTO processes(id,service_id,name,stage,responsible,rfi_id,tender_id,predecessor_id) VALUES(?,?,?,?,?,?,?,?)', (fields['id'],int(fields['service_id']),fields['name'],fields['stage'],fields['responsible'],fields['rfi_id'],fields['tender_id'],fields['predecessor_id'] or None))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'crear',fields['id'],json.dumps(fields,ensure_ascii=False)))
                    return self.respond(201, {'ok':True})
                except sqlite3.IntegrityError:
                    return self.respond(409, {'error':'ID duplicado o relación inválida'})
            if self.path == '/api/services':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                name=str(data.get('name','')).strip()
                if not name or len(name)>200:
                    return self.respond(400, {'error':'Indique un nombre de servicio válido'})
                try:
                    cursor=db.execute('INSERT INTO services(name) VALUES(?)',(name,))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'crear_servicio',str(cursor.lastrowid),json.dumps({'name':name},ensure_ascii=False)))
                    return self.respond(201, {'id':cursor.lastrowid,'name':name})
                except sqlite3.IntegrityError:
                    return self.respond(409, {'error':'El servicio ya existe'})
            if self.path == '/api/process-update':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                process_id=str(data.get('process_id','')).strip()
                name=str(data.get('name','')).strip()
                responsible=str(data.get('responsible','')).strip()
                if not process_id or not name or len(name)>200 or len(responsible)>200:
                    return self.respond(400, {'error':'Indique un nombre válido y un responsable de hasta 200 caracteres'})
                db.execute('BEGIN IMMEDIATE')
                previous=db.execute('SELECT name,responsible FROM processes WHERE id=?',(process_id,)).fetchone()
                if not previous: return self.respond(404, {'error':'Proceso no encontrado'})
                db.execute('UPDATE processes SET name=?,responsible=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?',(name,responsible,process_id))
                db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'actualizar_datos_proceso',process_id,json.dumps({'anterior':dict(previous),'name':name,'responsible':responsible},ensure_ascii=False)))
                return self.respond(200, {'ok':True})
            if self.path == '/api/process-years':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                process_id=str(data.get('process_id','')).strip()
                try:
                    years=[]
                    for field in ('rfi_year','tender_year'):
                        value=data.get(field,'')
                        year=None if value is None or str(value).strip()=='' else int(value)
                        if year is not None and not 1900<=year<=2100: raise ValueError()
                        years.append(year)
                    db.execute('BEGIN IMMEDIATE')
                    old=db.execute('SELECT rfi_year,tender_year FROM processes WHERE id=?',(process_id,)).fetchone()
                    if not old: return self.respond(404, {'error':'Proceso no encontrado'})
                    db.execute('UPDATE processes SET rfi_year=?,tender_year=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?',(*years,process_id))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'actualizar_anos',process_id,json.dumps({'anterior':dict(old),'rfi_year':years[0],'tender_year':years[1]},ensure_ascii=False)))
                    return self.respond(200, {'ok':True})
                except (ValueError,TypeError,OverflowError):
                    db.rollback();return self.respond(400, {'error':'Año inválido: indique un valor entre 1900 y 2100 o déjelo vacío'})
            if self.path == '/api/process-rfi':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                process_id=str(data.get('process_id','')).strip(); rfi_id=str(data.get('rfi_id','')).strip()
                if not process_id or not rfi_id or len(rfi_id)>200:
                    return self.respond(400, {'error':'Indique un ID de RFI válido'})
                db.execute('BEGIN IMMEDIATE')
                process=db.execute('SELECT id,rfi_id,tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
                if not process: return self.respond(404, {'error':'Proceso no encontrado'})
                if process['tender_id'] and process['tender_id'].casefold()==rfi_id.casefold():
                    return self.respond(400, {'error':'El ID de RFI debe ser distinto del ID de licitación'})
                if db.execute('SELECT 1 FROM processes WHERE id<>? AND lower(trim(rfi_id))=lower(?)',(process_id,rfi_id)).fetchone():
                    return self.respond(409, {'error':'Este ID de RFI ya pertenece a otro proceso'})
                db.execute('UPDATE processes SET rfi_id=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?',(rfi_id,process_id))
                db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'actualizar_id_rfi',process_id,json.dumps({'anterior':process['rfi_id'],'nuevo':rfi_id},ensure_ascii=False)))
                return self.respond(200, {'ok':True})
            if self.path == '/api/process-tender':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                process_id=str(data.get('process_id','')).strip()
                tender_id=str(data.get('tender_id','')).strip()
                if not process_id or not tender_id or len(tender_id)>200:
                    return self.respond(400, {'error':'Indique un ID de licitación válido'})
                process=db.execute('SELECT id,rfi_id,tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
                if not process:
                    return self.respond(404, {'error':'Proceso no encontrado'})
                if process['rfi_id'] and process['rfi_id'].casefold()==tender_id.casefold():
                    return self.respond(400, {'error':'El ID de licitación debe ser distinto del ID RFI'})
                db.execute('BEGIN IMMEDIATE')
                if db.execute('SELECT 1 FROM processes WHERE id<>? AND lower(trim(tender_id))=lower(?)',(process_id,tender_id)).fetchone():
                    return self.respond(409, {'error':'Este ID de licitación ya pertenece a otro proceso; revise los registros existentes.'})
                if process['tender_id'].casefold()!=tender_id.casefold() and db.execute('SELECT 1 FROM tender_offers WHERE process_id=?',(process_id,)).fetchone():
                    return self.respond(409, {'error':'El ID no puede cambiar mientras existan ofertas asociadas; requiere revisión y migración controlada.'})
                db.execute('UPDATE processes SET tender_id=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?',(tender_id,process_id))
                db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'actualizar_id_licitacion',process_id,json.dumps({'anterior':process['tender_id'],'nuevo':tender_id},ensure_ascii=False)))
                return self.respond(200, {'ok':True})
            if self.path == '/api/process-stage':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                process_id=str(data.get('process_id','')).strip()
                new_stage=str(data.get('stage','')).strip()
                if new_stage not in PROCESS_STAGES:
                    return self.respond(400, {'error':'Etapa inválida o no habilitada en desarrollo'})
                process=db.execute('SELECT id,stage,rfi_id,tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
                if not process:
                    return self.respond(404, {'error':'Proceso no encontrado'})
                if process['stage']==new_stage:
                    return self.respond(200, {'ok':True,'unchanged':True})
                # Reglas mínimas de prueba para impedir saltos evidentes. No equivalen
                # a autorizaciones ni publican en el sistema oficial.
                position=PROCESS_STAGES.index(new_stage)
                pending=[]
                if position >= PROCESS_STAGES.index('Consultas y reuniones RFI'):
                    if not process['rfi_id'].strip(): pending.append('Registrar ID de RFI')
                    pending += pending_local_reviews(db,process_id,'rfi')
                if position >= PROCESS_STAGES.index('Consultas y aclaraciones licitación'):
                    if not process['tender_id'].strip(): pending.append('Registrar ID de licitación')
                    pending += pending_local_reviews(db,process_id,'licitacion')
                if position >= PROCESS_STAGES.index('Implementación') and not db.execute('SELECT 1 FROM contracts WHERE process_id=?',(process_id,)).fetchone():
                    pending.append('Registrar contrato vinculado')
                if pending:
                    return self.respond(409, {'error':'No se puede avanzar. Pendiente: '+'; '.join(pending)+'. Controles locales de prueba; no sustituyen aprobaciones oficiales.'})
                db.execute('UPDATE processes SET stage=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?',(new_stage,process_id))
                db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'cambio_etapa',process_id,json.dumps({'anterior':process['stage'],'nueva':new_stage},ensure_ascii=False)))
                return self.respond(200, {'ok':True})
            if self.path == '/api/contracts':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    process_id=str(data.get('process_id','')).strip(); reference=str(data.get('reference','')).strip(); provider=str(data.get('provider','')).strip()
                    start=date.fromisoformat(str(data.get('start_date','')))
                    months=int(data['months']); total=int(data['initial_amount'])
                    end_text=str(data.get('end_date','')).strip(); end=date.fromisoformat(end_text) if end_text else None
                    recurring=str(data.get('recurring','no'))=='si'; lead=int(data.get('lead_months', 12))
                    if (end and end<start) or not 0<=lead<=120: raise ValueError()
                    if not process_id or not reference or len(reference)>200 or len(provider)>200 or not 1<=months<=240 or not 0<=total<=10**15: raise ValueError()
                    process=db.execute('SELECT tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
                    if not process or not process['tender_id'].strip():
                        return self.respond(400, {'error':'El proceso debe tener un ID de licitación antes de crear su contrato.'})
                    cursor=db.execute('INSERT INTO contracts(process_id,reference,provider,start_date,months,initial_amount,created_by,end_date,recurring,lead_months) VALUES(?,?,?,?,?,?,?,?,?,?)',(process_id,reference,provider,start.isoformat(),months,total,user['id'],end_text,int(recurring),lead))
                    contract_id=cursor.lastrowid; base,extra=divmod(total,months)
                    for i in range(months):
                        year=start.year+(start.month-1+i)//12; month=(start.month-1+i)%12+1
                        day=min(start.day,calendar.monthrange(year,month)[1])
                        db.execute('INSERT INTO installments(contract_id,installment_number,due_date,planned_amount) VALUES(?,?,?,?)',(contract_id,i+1,date(year,month,day).isoformat(),base+(i<extra)))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'crear_contrato',process_id,json.dumps({'contract_id':contract_id,'reference':reference,'amount':total,'months':months},ensure_ascii=False)))
                    return self.respond(201, {'id':contract_id,'ok':True})
                except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
                    db.rollback(); return self.respond(400, {'error':'Contrato inválido, duplicado o proceso inexistente'})
            if self.path == '/api/contract-changes':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    cid=int(data['contract_id']); value=int(data['amount']); description=str(data['description']).strip(); status=str(data['status'])
                    if not description or len(description)>2000 or status not in ('propuesta','aprobada') or abs(value)>10**15: raise ValueError()
                    c=db.execute('SELECT * FROM contracts WHERE id=?',(cid,)).fetchone()
                    if not c: raise ValueError()
                    current=c['initial_amount']+db.execute("SELECT COALESCE(SUM(amount),0) FROM contract_changes WHERE contract_id=? AND status='aprobada'",(cid,)).fetchone()[0]
                    if status=='aprobada' and current+value<0: raise ValueError()
                    db.execute('INSERT INTO contract_changes(contract_id,description,amount,status,created_by) VALUES(?,?,?,?,?)',(cid,description,value,status,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_modificacion',c['process_id'],json.dumps({'contract_id':cid,'amount':value,'status':status},ensure_ascii=False)))
                    return self.respond(201, {'ok':True})
                except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
                    db.rollback(); return self.respond(400, {'error':'Modificación inválida'})
            if self.path == '/api/contract-journal':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    cid=int(data['contract_id'])
                    kind=str(data.get('entry_type','')).strip()
                    subject=str(data.get('subject','')).strip()
                    details=str(data.get('details','')).strip()
                    responsible=str(data.get('responsible','')).strip()
                    due=str(data.get('due_date','')).strip()
                    evidence=str(data.get('evidence_ref','')).strip()
                    if kind not in ('hito','acuerdo','incidencia','entregable','cambio','aprendizaje') or not subject or not details or len(subject)>200 or len(details)>4000 or len(responsible)>200 or len(evidence)>500:
                        raise ValueError()
                    if due: date.fromisoformat(due)
                    contract=db.execute('SELECT process_id FROM contracts WHERE id=?',(cid,)).fetchone()
                    if not contract: raise ValueError()
                    cursor=db.execute('INSERT INTO contract_journal(contract_id,entry_type,subject,details,responsible,due_date,evidence_ref,created_by) VALUES(?,?,?,?,?,?,?,?)',(cid,kind,subject,details,responsible,due,evidence,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'anotacion_control_interno',contract['process_id'],json.dumps({'contract_id':cid,'entry_id':cursor.lastrowid},ensure_ascii=False)))
                    return self.respond(201, {'ok':True,'id':cursor.lastrowid})
                except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
                    db.rollback(); return self.respond(400, {'error':'Anotación inválida o contrato inexistente'})
            if self.path == '/api/financial-movements':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                try:
                    iid=int(data['installment_id']); kind=str(data['type']); value=int(data['amount']); reference=str(data['reference']).strip()
                    source_id=int(data['source_id']) if data.get('source_id') else None
                    if kind not in ('factura','nota_credito','pago','reverso') or not 0<value<=10**15 or not reference or len(reference)>200: raise ValueError()
                    db.execute('BEGIN IMMEDIATE')
                    q=db.execute('SELECT i.id,c.process_id FROM installments i JOIN contracts c ON c.id=i.contract_id WHERE i.id=?',(iid,)).fetchone()
                    if not q: raise ValueError()
                    if kind=='factura' and source_id: raise ValueError()
                    if kind!='factura':
                        expected='pago' if kind=='reverso' else 'factura'
                        source=db.execute('SELECT * FROM financial_movements WHERE id=? AND installment_id=? AND type=?',(source_id,iid,expected)).fetchone()
                        if not source: raise ValueError()
                        linked=db.execute('SELECT COALESCE(SUM(amount),0) FROM financial_movements WHERE source_id=? AND type=?',(source_id,kind)).fetchone()[0]
                        if linked+value>source['amount']: raise ValueError()
                    if kind in ('pago','nota_credito'):
                        # La suma de créditos y pagos netos no puede superar la
                        # factura de origen, aunque haya otras facturas en la cuota.
                        credits=db.execute("SELECT COALESCE(SUM(amount),0) FROM financial_movements WHERE source_id=? AND type='nota_credito'",(source_id,)).fetchone()[0]
                        payments=db.execute("SELECT COALESCE(SUM(amount),0) FROM financial_movements WHERE source_id=? AND type='pago'",(source_id,)).fetchone()[0]
                        reversed_paid=db.execute("SELECT COALESCE(SUM(r.amount),0) FROM financial_movements r JOIN financial_movements pay ON pay.id=r.source_id WHERE r.type='reverso' AND pay.type='pago' AND pay.source_id=?",(source_id,)).fetchone()[0]
                        if credits+payments-reversed_paid+value>source['amount']:
                            raise ValueError()
                    sums={r['type']:r['total'] for r in db.execute('SELECT type,SUM(amount) total FROM financial_movements WHERE installment_id=? GROUP BY type',(iid,))}
                    sums[kind]=sums.get(kind,0)+value
                    if sums.get('nota_credito',0)>sums.get('factura',0) or sums.get('reverso',0)>sums.get('pago',0) or sums.get('pago',0)-sums.get('reverso',0)>sums.get('factura',0)-sums.get('nota_credito',0): raise ValueError()
                    cursor=db.execute('INSERT INTO financial_movements(installment_id,type,amount,reference,source_id,created_by) VALUES(?,?,?,?,?,?)',(iid,kind,value,reference,source_id,user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_movimiento',q['process_id'],json.dumps({'movement_id':cursor.lastrowid,'type':kind,'amount':value},ensure_ascii=False)))
                    return self.respond(201, {'ok':True,'id':cursor.lastrowid})
                except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
                    db.rollback(); return self.respond(400, {'error':'Movimiento inválido o monto excede el documento relacionado'})
            if self.path == '/api/records':
                if user['role'] not in ('admin','editor'):
                    return self.respond(403, {'error':'Permiso insuficiente'})
                fields={k:str(data.get(k,'')).strip() for k in ('process_id','category','kind','description','event_date','responsible','status')}
                if fields['category'] not in ('rfi','licitacion','contrato','implementacion','continuidad') or not fields['process_id'] or not fields['kind'] or not fields['description'] or any(len(v)>2000 for v in fields.values()):
                    return self.respond(400, {'error':'Complete proceso, categoría, tipo y descripción'})
                if fields['event_date']:
                    try:
                        date.fromisoformat(fields['event_date'])
                    except ValueError:
                        return self.respond(400, {'error':'Fecha inválida'})
                try:
                    cursor=db.execute('INSERT INTO process_records(process_id,category,kind,description,event_date,responsible,status,created_by) VALUES(?,?,?,?,?,?,?,?)',(*fields.values(),user['id']))
                    db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'crear_registro',fields['process_id'],json.dumps({'record_id':cursor.lastrowid,**fields},ensure_ascii=False)))
                    return self.respond(201, {'ok':True,'id':cursor.lastrowid})
                except sqlite3.IntegrityError:
                    return self.respond(400, {'error':'Proceso inexistente o registro inválido'})
        self.respond(404, {'error':'No encontrado'})

if __name__ == '__main__':
    initialise()
    password = os.environ.get('MOP_DEV_PASSWORD', '')
    if len(password) < 12:
        raise SystemExit('Defina MOP_DEV_PASSWORD con al menos 12 caracteres para crear el usuario local de prueba.')
    with connect() as database:
        if not database.execute('SELECT 1 FROM users LIMIT 1').fetchone():
            database.execute('INSERT INTO users(username,password_hash,role) VALUES(?,?,?)', ('admin',password_hash(password),'admin'))
    print('Desarrollo local: http://127.0.0.1:8765 — solo datos ficticios', flush=True)
    ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
