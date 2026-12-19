"""Control local de versiones y revisiones: no representa aprobación institucional."""
import base64
import binascii
import hashlib
import json
import sqlite3
from dominio.permisos import permite
from pathlib import Path
from urllib.parse import parse_qs, urlsplit


def consultar(handler, db):
    if handler.path.startswith('/api/reviews?process='):
        process_id=parse_qs(urlsplit(handler.path).query).get('process',[''])[0]
        if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
            handler.respond(404, {'error':'Proceso no encontrado'}); return True
        versions=[]
        for row in db.execute('SELECT v.*,u.username AS author FROM review_versions v JOIN users u ON u.id=v.created_by WHERE v.process_id=? ORDER BY v.id DESC',(process_id,)).fetchall():
            item=dict(row)
            item['observations']=[dict(x) for x in db.execute('SELECT o.*,u.username AS author FROM review_observations o JOIN users u ON u.id=o.created_by WHERE o.version_id=? ORDER BY o.id',(row['id'],))]
            item['attachments']=[dict(x) for x in db.execute('SELECT a.id,a.filename,a.sha256,a.created_at,length(a.content) AS size,u.username AS author FROM review_attachments a JOIN users u ON u.id=a.created_by WHERE a.version_id=? ORDER BY a.id',(row['id'],))]
            versions.append(item)
        handler.respond(200, {'versions':versions}); return True
    if handler.path.startswith('/api/review-attachment/'):
        attachment_id=handler.path.removeprefix('/api/review-attachment/')
        if not attachment_id.isdigit():
            handler.respond(400, {'error':'Archivo inválido'}); return True
        attachment=db.execute('SELECT content,filename,sha256 FROM review_attachments WHERE id=?',(int(attachment_id),)).fetchone()
        if not attachment:
            handler.respond(404, {'error':'Archivo no encontrado'}); return True
        if hashlib.sha256(attachment['content']).hexdigest() != attachment['sha256']:
            handler.respond(409, {'error':'No se puede descargar: la integridad del archivo no coincide. Contacte a soporte.'}); return True
        suffix=Path(attachment['filename']).suffix.lower()
        handler.send_response(200)
        handler.send_header('Content-Type','application/octet-stream')
        handler.send_header('Content-Disposition',f'attachment; filename="documento-{attachment_id}{suffix}"')
        handler.send_header('X-Content-Type-Options','nosniff')
        handler.send_header('Cache-Control','no-store')
        handler.end_headers(); handler.wfile.write(attachment['content']); return True
    return False


def registrar(handler, db, user, data):
    if handler.path not in ('/api/review-version','/api/review-observation','/api/review-attachment'):
        return False
    if not permite(user['role'],'escritura'):
        handler.respond(403, {'error':'Permiso insuficiente'}); return True
    if handler.path == '/api/review-version':
        process_id=str(data.get('process_id','')).strip(); category=str(data.get('category','')).strip()
        description=str(data.get('description','')).strip(); reference=str(data.get('reference','')).strip()
        if category not in ('rfi','licitacion') or not process_id or not description or len(description)>1000 or len(reference)>500:
            handler.respond(400, {'error':'Complete etapa y descripción válidas'}); return True
        db.execute('BEGIN IMMEDIATE')
        if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
            handler.respond(404, {'error':'Proceso no encontrado'}); return True
        version=db.execute('SELECT COALESCE(MAX(version),0)+1 FROM review_versions WHERE process_id=? AND category=?',(process_id,category)).fetchone()[0]
        cursor=db.execute('INSERT INTO review_versions(process_id,category,version,description,reference,created_by) VALUES(?,?,?,?,?,?)',(process_id,category,version,description,reference,user['id']))
        db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'crear_version_revision',process_id,json.dumps({'version_id':cursor.lastrowid,'category':category,'version':version},ensure_ascii=False)))
        handler.respond(201, {'id':cursor.lastrowid,'version':version}); return True
    if handler.path == '/api/review-observation':
        try:
            version_id=int(data['version_id']); area=str(data.get('area','')).strip(); reviewer=str(data.get('reviewer','')).strip()
            decision=str(data.get('decision','')).strip(); comment=str(data.get('comment','')).strip()
            if not area or not reviewer or not comment or len(area)>200 or len(reviewer)>200 or len(comment)>4000 or decision not in ('observacion','conforme','rechazo'): raise ValueError()
            version=db.execute('SELECT process_id FROM review_versions WHERE id=?',(version_id,)).fetchone()
            if not version: raise ValueError()
            cursor=db.execute('INSERT INTO review_observations(version_id,area,reviewer,decision,comment,created_by) VALUES(?,?,?,?,?,?)',(version_id,area,reviewer,decision,comment,user['id']))
            db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_revision',version['process_id'],json.dumps({'version_id':version_id,'observation_id':cursor.lastrowid,'decision':decision},ensure_ascii=False)))
            handler.respond(201, {'id':cursor.lastrowid}); return True
        except (ValueError,KeyError,TypeError,sqlite3.IntegrityError):
            db.rollback(); handler.respond(400, {'error':'Revisión inválida o versión inexistente'}); return True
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
        handler.respond(201, {'id':cursor.lastrowid,'sha256':digest}); return True
    except (ValueError,KeyError,TypeError,binascii.Error,sqlite3.IntegrityError):
        db.rollback(); handler.respond(400, {'error':'Archivo inválido, demasiado grande o versión inexistente'}); return True
