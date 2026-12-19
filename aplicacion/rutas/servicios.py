"""Rutas de servicios de la aplicación de desarrollo local."""
import json
import sqlite3

from dominio.permisos import permite


def consultar(handler, db):
    if handler.path != '/api/services':
        return False
    rows = db.execute('SELECT id,name FROM services ORDER BY name COLLATE NOCASE').fetchall()
    handler.respond(200, {'services': [dict(row) for row in rows]})
    return True


def registrar(handler, db, user, data):
    if handler.path != '/api/services':
        return False
    if not permite(user['role'], 'escritura'):
        handler.respond(403, {'error': 'Permiso insuficiente'})
        return True
    name = str(data.get('name', '')).strip()
    if not name or len(name) > 200:
        handler.respond(400, {'error': 'Indique un nombre de servicio válido'})
        return True
    try:
        cursor = db.execute('INSERT INTO services(name) VALUES(?)', (name,))
        service_id = cursor.lastrowid
        db.execute(
            'INSERT INTO audit_events(user_id,action,entity_id,details) VALUES(?,?,?,?)',
            (user['id'], 'crear_servicio', str(service_id), json.dumps({'name': name}, ensure_ascii=False)),
        )
        handler.respond(201, {'id': service_id, 'name': name})
    except sqlite3.IntegrityError:
        handler.respond(409, {'error': 'El servicio ya existe'})
    return True
