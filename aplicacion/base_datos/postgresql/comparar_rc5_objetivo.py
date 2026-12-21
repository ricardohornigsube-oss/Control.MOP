"""Comparación de prueba RC5 contra PostgreSQL; consultas de solo lectura.

No migra datos, no verifica archivos y no certifica conciliación ni seguridad.
"""
import psycopg

from dominio.preflight_rc5 import FINANCIEROS, _fecha_valida, _importe, previsualizar_respaldo

TIPOS = {'Factura':'factura', 'Nota de crédito':'nota_credito',
         'Pago':'pago', 'Reverso':'reverso'}


def _mapa(valor, nombre, uno_a_uno=True):
    if not isinstance(valor, dict) or any(
            not isinstance(k, str) or not k.strip() or
            not isinstance(v, str) or not v.strip()
            for k, v in valor.items()):
        raise ValueError(f'{nombre}: se requiere un mapa de IDs explícitos')
    if uno_a_uno and len(set(valor.values())) != len(valor):
        raise ValueError(f'{nombre}: dos registros de origen no pueden usar el mismo destino')
    return valor


def comparar_rc5_objetivo(dsn, respaldo, correspondencias):
    """Contrasta solo registros explícitamente mapeados, en una transacción READ ONLY."""
    if not isinstance(dsn, str) or not dsn.strip():
        raise ValueError('Se requiere un DSN de prueba explícito')
    preflight = previsualizar_respaldo(respaldo)
    if not isinstance(correspondencias, dict):
        raise ValueError('Se requieren correspondencias explícitas')
    iniciativas = _mapa(correspondencias.get('iniciativas'), 'iniciativas')
    servicios = _mapa(correspondencias.get('servicios'), 'servicios', uno_a_uno=False)
    eventos = _mapa(correspondencias.get('eventos'), 'eventos')
    procesos_origen = {p['id']: p for p in respaldo['processes']
                       if isinstance(p.get('id'), str) and p['id'].strip()}
    financieros = {r['id']: r for r in respaldo['records']
                   if isinstance(r.get('id'), str) and r['id'].strip()
                   and r.get('type') in FINANCIEROS}
    if (set(iniciativas) - set(procesos_origen) or set(servicios) - set(procesos_origen)
            or set(eventos) - set(financieros)):
        raise ValueError('Las correspondencias contienen IDs inexistentes en el respaldo')
    if len(procesos_origen) != len(respaldo['processes']):
        raise ValueError('Resuelva procesos sin ID o con ID duplicado antes de comparar')
    registro_ids = [r.get('id') for r in respaldo['records']]
    if any(not isinstance(x, str) or not x.strip() for x in registro_ids) or len(set(registro_ids)) != len(registro_ids):
        raise ValueError('Resuelva registros sin ID o con ID duplicado antes de comparar')
    if any(x['codigo'] in ('id_invalido','id_duplicado') for x in preflight['alertas']):
        raise ValueError('Resuelva IDs duplicados o inválidos antes de comparar')

    with psycopg.connect(dsn) as db:
        db.execute('SET TRANSACTION READ ONLY')
        filas_i = db.execute(
            'SELECT id, servicio_id, nombre, predecesora_id FROM cartera_iniciativas WHERE id = ANY(%s)',
            (list(iniciativas.values()),)).fetchall()
        filas_e = db.execute(
            '''SELECT e.id,e.tipo,e.fecha,e.monto,e.moneda,e.contrato_id,e.origen_id,p.iniciativa_id
               FROM cartera_eventos_financieros e
               JOIN cartera_contratos c ON c.id=e.contrato_id
               JOIN cartera_procedimientos p ON p.id=c.procedimiento_id
               WHERE e.id = ANY(%s)''', (list(eventos.values()),)).fetchall()
        extras = db.execute(
            '''SELECT count(*) FROM cartera_eventos_financieros e
               JOIN cartera_contratos c ON c.id=e.contrato_id
               JOIN cartera_procedimientos p ON p.id=c.procedimiento_id
               WHERE p.iniciativa_id = ANY(%s)
                 AND e.tipo IN ('factura','nota_credito','pago','reverso')
                 AND NOT (e.id = ANY(%s))''',
            (list(iniciativas.values()), list(eventos.values()))).fetchone()[0]
    destino_i = {x[0]: x for x in filas_i}
    destino_e = {x[0]: x for x in filas_e}
    incidencias = []

    def anotar(codigo, entidad, identificador):
        incidencias.append({'codigo':codigo, 'entidad':entidad, 'id_origen':identificador})

    if extras:
        anotar('movimientos_destino_no_mapeados', 'destino', '')
    for identificador, p in procesos_origen.items():
        id_destino = iniciativas.get(identificador)
        if not id_destino:
            anotar('proceso_sin_correspondencia', 'proceso', identificador)
            continue
        destino = destino_i.get(id_destino)
        if not destino:
            anotar('iniciativa_destino_no_encontrada', 'proceso', identificador)
            continue
        if destino[2] != p.get('name'):
            anotar('nombre_diferente', 'proceso', identificador)
        if identificador not in servicios:
            anotar('servicio_sin_correspondencia', 'proceso', identificador)
        elif destino[1] != servicios[identificador]:
            anotar('servicio_diferente', 'proceso', identificador)
        sucesor = p.get('successor')
        if sucesor:
            if sucesor not in iniciativas:
                anotar('sucesor_sin_correspondencia', 'proceso', identificador)
            else:
                destino_sucesor = destino_i.get(iniciativas[sucesor])
                if not destino_sucesor or destino_sucesor[3] != id_destino:
                    anotar('continuidad_diferente', 'proceso', identificador)

    for identificador, r in financieros.items():
        id_destino = eventos.get(identificador)
        if not id_destino:
            anotar('movimiento_sin_correspondencia', 'registro', identificador)
            continue
        destino = destino_e.get(id_destino)
        if not destino:
            anotar('movimiento_destino_no_encontrado', 'registro', identificador)
            continue
        if destino[1] != TIPOS[r['type']]:
            anotar('tipo_financiero_diferente', 'registro', identificador)
        monto = _importe(r.get('amount'))
        if monto is None or destino[3] != monto:
            anotar('monto_invalido_o_diferente', 'registro', identificador)
        if not _fecha_valida(r.get('date')) or destino[2].isoformat() != r['date']:
            anotar('fecha_invalida_o_diferente', 'registro', identificador)
        moneda = r.get('currency') or r.get('moneda')
        if not isinstance(moneda, str) or not moneda.strip():
            anotar('moneda_origen_no_declarada', 'registro', identificador)
        elif destino[4] != moneda.strip().upper():
            anotar('moneda_diferente', 'registro', identificador)
        id_iniciativa = iniciativas.get(r.get('processId'))
        if not id_iniciativa or destino[7] != id_iniciativa:
            anotar('proceso_del_movimiento_diferente', 'registro', identificador)
        origen = r.get('sourceId')
        if origen and (origen not in eventos or destino[6] != eventos[origen]):
            anotar('origen_financiero_diferente_o_sin_correspondencia', 'registro', identificador)
    return {
        'procesos_origen':len(respaldo['processes']),
        'movimientos_financieros_origen':len(financieros),
        'iniciativas_mapeadas_encontradas':len(destino_i),
        'movimientos_mapeados_encontrados':len(destino_e),
        'movimientos_extra_en_iniciativas_mapeadas':extras,
        'alertas_previas':preflight['alertas'],
        'incidencias':incidencias,
        'documentos_no_verificados':sum(preflight['documentos'].values()),
        'apto_para_produccion':False,
        'alcance':'Compara movimientos mapeados y cuenta extras en iniciativas mapeadas; no verifica contenido documental ni saldos oficiales.',
    }
