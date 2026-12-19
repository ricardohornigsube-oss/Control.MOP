"""Creación de procesos para el servidor local de desarrollo."""
import json
import sqlite3

from dominio.permisos import permite


def registrar(handler, db, user, data):
    if handler.path != '/api/processes':
        return False

    def responder(status, body):
        handler.respond(status, body)
        return True

    if not permite(user['role'], 'escritura'):
        return responder(403, {'error': 'Permiso insuficiente'})
    campos = {k: str(data.get(k, '')).strip() for k in (
        'id', 'name', 'service_id', 'stage', 'responsible', 'rfi_id',
        'tender_id', 'predecessor_id',
    )}
    if not all(campos[k] for k in ('id', 'name', 'service_id', 'stage')) or any(len(v) > 200 for v in campos.values()):
        return responder(400, {'error': 'Complete ID, nombre, servicio y etapa (máximo 200 caracteres)'})
    if campos['rfi_id'] and campos['rfi_id'].casefold() == campos['tender_id'].casefold():
        return responder(400, {'error': 'Los ID RFI y licitación deben ser distintos'})
    if 'publicaci' in campos['stage'].casefold():
        return responder(400, {'error': 'No se puede registrar una publicación: faltan revisiones por versión y transición institucional implementadas.'})
    if campos['stage'] not in ('Idea', 'Idea / necesidad'):
        return responder(400, {'error': 'Los procesos nuevos deben comenzar como idea. La migración de procesos históricos requiere un procedimiento separado.'})
    try:
        db.execute('BEGIN IMMEDIATE')
        if not campos['service_id'].isdigit() or not db.execute('SELECT 1 FROM services WHERE id=?', (int(campos['service_id']),)).fetchone():
            return responder(400, {'error': 'Seleccione un servicio existente'})
        for columna in ('rfi_id', 'tender_id'):
            if campos[columna] and db.execute(f'SELECT 1 FROM processes WHERE lower(trim({columna}))=lower(?)', (campos[columna],)).fetchone():
                return responder(409, {'error': 'El identificador de ' + ('RFI' if columna == 'rfi_id' else 'licitación') + ' ya está asociado a otro proceso; revise los registros existentes.'})
        if campos['predecessor_id'] and not db.execute('SELECT 1 FROM processes WHERE id=? AND service_id=?', (campos['predecessor_id'], int(campos['service_id']))).fetchone():
            return responder(400, {'error': 'El predecesor debe existir y pertenecer al mismo servicio'})
        db.execute(
            'INSERT INTO processes(id,service_id,name,stage,responsible,rfi_id,tender_id,predecessor_id) VALUES(?,?,?,?,?,?,?,?)',
            (campos['id'], int(campos['service_id']), campos['name'], campos['stage'], campos['responsible'], campos['rfi_id'], campos['tender_id'], campos['predecessor_id'] or None),
        )
        db.execute(
            'INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',
            (user['id'], 'crear', campos['id'], json.dumps(campos, ensure_ascii=False)),
        )
        return responder(201, {'ok': True})
    except sqlite3.IntegrityError:
        db.rollback()
        return responder(409, {'error': 'ID duplicado o relación inválida'})
