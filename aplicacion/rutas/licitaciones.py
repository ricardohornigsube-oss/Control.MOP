"""Rutas de consultas, ofertas y recomendaciones de desarrollo local."""
import json
import sqlite3
from dominio.finanzas import monto_entero
from dominio.permisos import permite
from datetime import date


def responder(handler, *args):
    handler.respond(*args)
    return True


def consultar(self, db):
    if self.path.startswith('/api/market-questions?'):
        from urllib.parse import parse_qs, urlsplit
        query=parse_qs(urlsplit(self.path).query);process_id=query.get('process',[''])[0];category=query.get('category',[''])[0]
        if category not in ('rfi','licitacion'): return responder(self, 400, {'error':'Etapa inválida'})
        if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone(): return responder(self, 404, {'error':'Proceso no encontrado'})
        rows=db.execute('SELECT id,category,question,provider,question_date,answer,answered_by,answer_date,created_at FROM market_questions WHERE process_id=? AND category=? ORDER BY id DESC',(process_id,category)).fetchall()
        return responder(self, 200, {'questions':[dict(row) for row in rows]})
    if self.path.startswith('/api/tender-offers?process='):
        from urllib.parse import parse_qs, urlsplit
        process_id=parse_qs(urlsplit(self.path).query).get('process',[''])[0]
        if not db.execute('SELECT 1 FROM processes WHERE id=?',(process_id,)).fetchone():
            return responder(self, 404, {'error':'Proceso no encontrado'})
        rows=db.execute('SELECT o.id,o.tender_id,o.provider,o.reference,o.amount,o.technical_score,o.comment,o.created_at,u.username AS author FROM tender_offers o JOIN users u ON u.id=o.created_by WHERE o.process_id=? ORDER BY o.id',(process_id,)).fetchall()
        recommendations=db.execute('SELECT r.id,r.offer_id,r.rationale,r.created_at,u.username AS author,o.provider,o.reference FROM tender_recommendations r JOIN tender_offers o ON o.id=r.offer_id JOIN users u ON u.id=r.created_by WHERE r.process_id=? ORDER BY r.id DESC',(process_id,)).fetchall()
        return responder(self, 200, {'offers':[dict(x) for x in rows],'recommendations':[dict(x) for x in recommendations]})
    return False


def registrar(self, db, user, data):
    if self.path == '/api/market-question':
        if not permite(user['role'],'escritura'): return responder(self, 403, {'error':'Permiso insuficiente'})
        try:
            process_id=str(data.get('process_id','')).strip();category=str(data.get('category','')).strip();question=str(data.get('question','')).strip();provider=str(data.get('provider','')).strip();question_date=str(data.get('question_date','')).strip()
            if category not in ('rfi','licitacion') or not question or not provider or len(question)>4000 or len(provider)>200: raise ValueError()
            date.fromisoformat(question_date)
            process=db.execute('SELECT rfi_id,tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
            if not process or not process['rfi_id' if category=='rfi' else 'tender_id'].strip(): return responder(self, 400, {'error':'Registre primero el ID de esta etapa'})
            cursor=db.execute('INSERT INTO market_questions(process_id,category,question,provider,question_date,created_by) VALUES(?,?,?,?,?,?)',(process_id,category,question,provider,question_date,user['id']))
            db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_consulta',process_id,json.dumps({'question_id':cursor.lastrowid,'category':category},ensure_ascii=False)))
            return responder(self, 201, {'id':cursor.lastrowid})
        except (ValueError,TypeError,sqlite3.IntegrityError):
            db.rollback();return responder(self, 400, {'error':'Consulta inválida'})
    if self.path == '/api/market-answer':
        if not permite(user['role'],'escritura'): return responder(self, 403, {'error':'Permiso insuficiente'})
        try:
            question_id=int(data['question_id']);answer=str(data.get('answer','')).strip();answered_by=str(data.get('answered_by','')).strip();answer_date=str(data.get('answer_date','')).strip()
            if not answer or not answered_by or len(answer)>4000 or len(answered_by)>200: raise ValueError()
            date.fromisoformat(answer_date);db.execute('BEGIN IMMEDIATE')
            question=db.execute('SELECT process_id,question_date,answer FROM market_questions WHERE id=?',(question_id,)).fetchone()
            if not question: return responder(self, 404, {'error':'Consulta no encontrada'})
            if answer_date<question['question_date']: return responder(self, 400, {'error':'La respuesta no puede ser anterior a la consulta'})
            if question['answer']: return responder(self, 409, {'error':'La respuesta ya fue registrada; cualquier corrección requiere una nueva versión controlada'})
            db.execute('UPDATE market_questions SET answer=?,answered_by=?,answer_date=? WHERE id=?',(answer,answered_by,answer_date,question_id))
            db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_respuesta',question['process_id'],json.dumps({'question_id':question_id},ensure_ascii=False)))
            return responder(self, 200, {'ok':True})
        except (ValueError,KeyError,TypeError,sqlite3.IntegrityError):
            db.rollback();return responder(self, 400, {'error':'Respuesta inválida'})
    if self.path == '/api/tender-recommendation':
        if not permite(user['role'],'escritura'):
            return responder(self, 403, {'error':'Permiso insuficiente'})
        try:
            process_id=str(data.get('process_id','')).strip(); offer_id=int(data['offer_id']); rationale=str(data.get('rationale','')).strip()
            if not process_id or not rationale or len(rationale)>4000: raise ValueError()
            db.execute('BEGIN IMMEDIATE')
            if not db.execute('SELECT 1 FROM tender_offers WHERE id=? AND process_id=?',(offer_id,process_id)).fetchone():
                return responder(self, 400, {'error':'La oferta debe pertenecer al proceso seleccionado'})
            cursor=db.execute('INSERT INTO tender_recommendations(process_id,offer_id,rationale,created_by) VALUES(?,?,?,?)',(process_id,offer_id,rationale,user['id']))
            db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'recomendacion_no_oficial',process_id,json.dumps({'recommendation_id':cursor.lastrowid,'offer_id':offer_id},ensure_ascii=False)))
            return responder(self, 201, {'id':cursor.lastrowid})
        except (ValueError,KeyError,TypeError,sqlite3.IntegrityError):
            db.rollback();return responder(self, 400, {'error':'Recomendación inválida'})
    if self.path == '/api/tender-offers':
        if not permite(user['role'],'escritura'):
            return responder(self, 403, {'error':'Permiso insuficiente'})
        try:
            process_id=str(data.get('process_id','')).strip();provider=str(data.get('provider','')).strip()
            reference=str(data.get('reference','')).strip();comment=str(data.get('comment','')).strip()
            amount=monto_entero(data['amount']);raw_score=str(data.get('technical_score','')).strip()
            score=int(raw_score) if raw_score else None
            if not process_id or not provider or not reference or len(provider)>200 or len(reference)>200 or len(comment)>2000 or not 0<=amount<=10**15 or (score is not None and not 0<=score<=100): raise ValueError()
            db.execute('BEGIN IMMEDIATE')
            process=db.execute('SELECT tender_id FROM processes WHERE id=?',(process_id,)).fetchone()
            if not process or not process['tender_id'].strip():
                return responder(self, 400, {'error':'Registre primero el identificador de licitación del proceso'})
            cursor=db.execute('INSERT INTO tender_offers(process_id,tender_id,provider,reference,amount,technical_score,comment,created_by) VALUES(?,?,?,?,?,?,?,?)',(process_id,process['tender_id'],provider,reference,amount,score,comment,user['id']))
            db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_oferta',process_id,json.dumps({'offer_id':cursor.lastrowid,'reference':reference},ensure_ascii=False)))
            return responder(self, 201, {'id':cursor.lastrowid})
        except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
            db.rollback();return responder(self, 400, {'error':'Oferta inválida o referencia duplicada'})
    return False

