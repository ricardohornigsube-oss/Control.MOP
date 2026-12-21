"""Carga transaccional del modelo objetivo en un esquema PostgreSQL de prueba.

No conectada al servidor ni autorizada para datos institucionales reales.
"""
from collections import defaultdict, deque
from copy import deepcopy

import psycopg
from psycopg import sql
from psycopg.rows import dict_row

from dominio.modelo_cartera import ErrorModelo, validar_cartera


def _orden_dependencias(filas, campo):
    """Antecesores antes que sucesores, sin alterar los objetos originales."""
    pendientes = {x['id']: x for x in filas}
    hijos = defaultdict(list)
    listos = deque()
    for fila in filas:
        padre = fila.get(campo)
        if padre:
            hijos[padre].append(fila['id'])
        else:
            listos.append(fila['id'])
    resultado = []
    while listos:
        identificador = listos.popleft()
        resultado.append(pendientes[identificador])
        listos.extend(hijos[identificador])
    if len(resultado) != len(filas):
        raise ErrorModelo('No se pueden ordenar las referencias; revise IDs y ciclos')
    return resultado


def _verificar_referencias_exactas(datos):
    """Evita que las reglas de comparación Python y SQL difieran silenciosamente."""
    campos = {
        'iniciativas': [('servicio_id', 'servicios'), ('predecesora_id', 'iniciativas')],
        'rfis': [('iniciativa_id', 'iniciativas')],
        'procedimientos': [('iniciativa_id', 'iniciativas'), ('rfi_id', 'rfis')],
        'contratos': [('procedimiento_id', 'procedimientos')],
        'items_contrato': [('contrato_id', 'contratos')],
        'eventos_financieros': [('contrato_id', 'contratos'), ('item_id', 'items_contrato'),
                                 ('origen_id', 'eventos_financieros')],
        'ajustes_presupuesto': [('presupuesto_id', 'presupuestos')],
        'asignaciones_presupuesto': [('presupuesto_id', 'presupuestos'), ('item_id', 'items_contrato')],
        'versiones_documento': [('documento_id', 'documentos')],
        'revisiones_documento': [('version_id', 'versiones_documento'), ('persona_id', 'personas')],
    }
    for coleccion, relaciones in campos.items():
        for fila in datos.get(coleccion, []):
            for campo, destino in relaciones:
                valor = fila.get(campo)
                if valor and valor not in {x['id'] for x in datos.get(destino, [])}:
                    raise ErrorModelo(f'{coleccion}.{campo}: el ID debe coincidir exactamente con el origen')
    tipo_destino = {'iniciativa':'iniciativas', 'rfi':'rfis',
                    'procedimiento':'procedimientos', 'contrato':'contratos'}
    for documento in datos.get('documentos', []):
        destino = tipo_destino[documento['entidad_tipo']]
        if documento['entidad_id'] not in {x['id'] for x in datos.get(destino, [])}:
            raise ErrorModelo('documento.entidad_id: el ID debe coincidir exactamente con el origen')


def _insertar(db, tabla, columnas, valores):
    consulta = sql.SQL('INSERT INTO {} ({}) VALUES ({})').format(
        sql.Identifier(tabla), sql.SQL(', ').join(map(sql.Identifier, columnas)),
        sql.SQL(', ').join(sql.Placeholder() for _ in columnas))
    db.execute(consulta, valores)


def cargar_cartera_ficticia(dsn, cartera):
    """Inserta un lote nuevo completo o no inserta nada; nunca sobrescribe.

    El DSN debe apuntar a un esquema aislado ya preparado con la migración 001.
    Esta función no implementa autenticación, migración ni autorización MOP.
    """
    if not isinstance(dsn, str) or not dsn.strip():
        raise ValueError('Se requiere un DSN de PostgreSQL explícito')
    copia = deepcopy(cartera)
    conteos = validar_cartera(copia)
    _verificar_referencias_exactas(copia)
    iniciativas = _orden_dependencias(copia.get('iniciativas', []), 'predecesora_id')
    eventos = _orden_dependencias(copia.get('eventos_financieros', []), 'origen_id')
    evento_por_id = {e['id']: e for e in eventos}
    presupuesto_por_id = {p['id']: p for p in copia.get('presupuestos', [])}

    conjuntos = [
        ('servicios', 'cartera_servicios', ('id','nombre')),
        ('iniciativas', 'cartera_iniciativas', ('id','servicio_id','nombre','predecesora_id')),
        ('rfis', 'cartera_rfis', ('id','iniciativa_id')),
        ('procedimientos', 'cartera_procedimientos', ('id','iniciativa_id','rfi_id','modalidad')),
        ('contratos', 'cartera_contratos', ('id','procedimiento_id','moneda','monto_original','inicio','termino')),
        ('items_contrato', 'cartera_items_contrato', ('id','contrato_id','nombre','subtitulo','moneda','monto')),
        ('eventos_financieros', 'cartera_eventos_financieros', ('id','contrato_id','item_id','tipo','fecha','monto','moneda','origen_id','origen_tipo')),
        ('presupuestos', 'cartera_presupuestos', ('id','ano','subtitulo','fuente','moneda','inicial')),
        ('ajustes_presupuesto', 'cartera_ajustes_presupuesto', ('id','presupuesto_id','monto','fecha','referencia')),
        ('asignaciones_presupuesto', 'cartera_asignaciones_presupuesto', ('id','presupuesto_id','item_id','subtitulo','moneda','monto')),
        ('personas', 'cartera_personas', ('id','nombre','area')),
        ('documentos', 'cartera_documentos', ('id','nombre','iniciativa_id','rfi_id','procedimiento_id','contrato_id')),
        ('versiones_documento', 'cartera_versiones_documento', ('id','documento_id','numero','fecha','referencia')),
        ('revisiones_documento', 'cartera_revisiones_documento', ('id','version_id','persona_id','area','decision','comentario','fecha')),
    ]
    ordenadas = {'iniciativas': iniciativas, 'eventos_financieros': eventos}
    with psycopg.connect(dsn) as db:
        for coleccion, tabla, columnas in conjuntos:
            for original in ordenadas.get(coleccion, copia.get(coleccion, [])):
                fila = dict(original)
                if coleccion == 'eventos_financieros' and fila.get('origen_id'):
                    fila['origen_tipo'] = evento_por_id[fila['origen_id']]['tipo']
                if coleccion == 'asignaciones_presupuesto':
                    presupuesto = presupuesto_por_id[fila['presupuesto_id']]
                    fila['subtitulo'], fila['moneda'] = presupuesto['subtitulo'], presupuesto['moneda']
                if coleccion == 'documentos':
                    fila[fila['entidad_tipo'] + '_id'] = fila['entidad_id']
                _insertar(db, tabla, columnas, [fila.get(c) for c in columnas])
    return conteos


def registrar_evento_ficticio(dsn, evento):
    """Registra un evento con bloqueo por contrato en PostgreSQL aislado.

    Solo coordina operaciones que utilizan esta función. No protege escrituras
    SQL directas ni constituye autenticación o autorización.
    """
    if not isinstance(dsn, str) or not dsn.strip():
        raise ValueError('Se requiere un DSN de prueba explícito')
    if not isinstance(evento, dict):
        raise ErrorModelo('El evento debe ser un objeto')
    nuevo = deepcopy(evento)
    if nuevo.get('tipo') in {'pago', 'nota_credito', 'reverso'} and not nuevo.get('origen_id'):
        raise ErrorModelo('El movimiento requiere documento de origen para su registro')
    with psycopg.connect(dsn, row_factory=dict_row) as db:
        contrato = db.execute(
            '''SELECT c.id,c.procedimiento_id,c.moneda,c.monto_original,c.inicio,c.termino,
                      p.iniciativa_id,p.modalidad,i.servicio_id,i.nombre AS iniciativa_nombre,
                      s.nombre AS servicio_nombre
               FROM cartera_contratos c
               JOIN cartera_procedimientos p ON p.id=c.procedimiento_id
               JOIN cartera_iniciativas i ON i.id=p.iniciativa_id
               JOIN cartera_servicios s ON s.id=i.servicio_id
               WHERE c.id=%s FOR UPDATE OF c''',
            (nuevo.get('contrato_id'),)).fetchone()
        if not contrato:
            raise ErrorModelo('No existe el contrato indicado')
        anteriores = db.execute(
            '''SELECT id,contrato_id,item_id,tipo,fecha,monto,moneda,origen_id
               FROM cartera_eventos_financieros WHERE contrato_id=%s''',
            (contrato['id'],)).fetchall()
        for anterior in anteriores:
            anterior['fecha'] = anterior['fecha'].isoformat()
        items = db.execute(
            '''SELECT id,contrato_id,nombre,subtitulo,moneda,monto
               FROM cartera_items_contrato WHERE contrato_id=%s''',
            (contrato['id'],)).fetchall()
        instantanea = {
            'servicios':[{'id':contrato['servicio_id'], 'nombre':contrato['servicio_nombre']}],
            'iniciativas':[{'id':contrato['iniciativa_id'], 'nombre':contrato['iniciativa_nombre'],
                            'servicio_id':contrato['servicio_id']}],
            'procedimientos':[{'id':contrato['procedimiento_id'], 'iniciativa_id':contrato['iniciativa_id'],
                               'modalidad':contrato['modalidad']}],
            'contratos':[{'id':contrato['id'], 'procedimiento_id':contrato['procedimiento_id'],
                          'moneda':contrato['moneda'], 'monto_original':contrato['monto_original'],
                          'inicio':contrato['inicio'].isoformat(), 'termino':contrato['termino'].isoformat()}],
            'items_contrato':items,
            'eventos_financieros':anteriores + [nuevo],
        }
        validar_cartera(instantanea)
        _verificar_referencias_exactas(instantanea)
        origen = next((x for x in anteriores if x['id'] == nuevo.get('origen_id')), None)
        nuevo['origen_tipo'] = origen['tipo'] if origen else None
        columnas = ('id','contrato_id','item_id','tipo','fecha','monto','moneda','origen_id','origen_tipo')
        _insertar(db, 'cartera_eventos_financieros', columnas, [nuevo.get(c) for c in columnas])
    return {'id':nuevo['id'], 'contrato_id':contrato['id'], 'resultado':'registrado_en_prueba'}
