"""Registro financiero local; no ejecuta ni acredita pagos oficiales."""
import json
import sqlite3
from dominio.permisos import permite
from dominio.finanzas import monto_entero


def registrar_movimiento(handler, db, user, data):
    if handler.path != '/api/financial-movements':
        return False
    if not permite(user['role'],'escritura'):
        handler.respond(403, {'error':'Permiso insuficiente'}); return True
    try:
        iid=int(data['installment_id']); kind=str(data['type']); value=monto_entero(data['amount']); reference=str(data['reference']).strip()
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
            if kind != 'pago' and linked+value>source['amount']: raise ValueError()
        if kind in ('pago','nota_credito'):
            credits=db.execute("SELECT COALESCE(SUM(amount),0) FROM financial_movements WHERE source_id=? AND type='nota_credito'",(source_id,)).fetchone()[0]
            payments=db.execute("SELECT COALESCE(SUM(amount),0) FROM financial_movements WHERE source_id=? AND type='pago'",(source_id,)).fetchone()[0]
            reversed_paid=db.execute("SELECT COALESCE(SUM(r.amount),0) FROM financial_movements r JOIN financial_movements pay ON pay.id=r.source_id WHERE r.type='reverso' AND pay.type='pago' AND pay.source_id=?",(source_id,)).fetchone()[0]
            if credits+payments-reversed_paid+value>source['amount']: raise ValueError()
        sums={r['type']:r['total'] for r in db.execute('SELECT type,SUM(amount) total FROM financial_movements WHERE installment_id=? GROUP BY type',(iid,))}
        sums[kind]=sums.get(kind,0)+value
        if sums.get('nota_credito',0)>sums.get('factura',0) or sums.get('reverso',0)>sums.get('pago',0) or sums.get('pago',0)-sums.get('reverso',0)>sums.get('factura',0)-sums.get('nota_credito',0): raise ValueError()
        cursor=db.execute('INSERT INTO financial_movements(installment_id,type,amount,reference,source_id,created_by) VALUES(?,?,?,?,?,?)',(iid,kind,value,reference,source_id,user['id']))
        db.execute('INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',(user['id'],'registrar_movimiento',q['process_id'],json.dumps({'movement_id':cursor.lastrowid,'type':kind,'amount':value},ensure_ascii=False)))
        handler.respond(201, {'ok':True,'id':cursor.lastrowid}); return True
    except (ValueError,KeyError,TypeError,OverflowError,sqlite3.IntegrityError):
        db.rollback(); handler.respond(400, {'error':'Movimiento inválido o monto excede el documento relacionado'}); return True
