"""Revisión previa, sin escritura, de respaldos RC5 para el modelo objetivo.

No importa, modifica ni declara aptos datos institucionales. No devuelve
contenido de archivos ni nombres de servicios o personas en su informe.
"""
from collections import Counter
from datetime import date
import re

FINANCIEROS = {'Factura', 'Nota de crédito', 'Pago', 'Reverso'}
ORIGENES = {'Pago': 'Factura', 'Nota de crédito': 'Factura', 'Reverso': 'Pago'}
MAX_ENTERO_SEGURO_JS = 9007199254740991


def _clave(valor):
    return valor.strip().casefold() if isinstance(valor, str) else ''


def _fecha_valida(valor):
    if not isinstance(valor, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', valor):
        return False
    try:
        return date.fromisoformat(valor).isoformat() == valor
    except ValueError:
        return False


def _importe(valor):
    if isinstance(valor, bool):
        return None
    if isinstance(valor, int):
        numero = valor
    elif isinstance(valor, str) and re.fullmatch(r'\d+', valor.strip()):
        numero = int(valor.strip())
    else:
        return None
    return numero if 0 <= numero <= MAX_ENTERO_SEGURO_JS else None


def previsualizar_respaldo(copia):
    """Retorna conteos, totales declarados y alertas sin tocar origen ni destino."""
    if not isinstance(copia, dict) or copia.get('schema') != 'mop-rc5-prototype' or copia.get('version') != 1:
        raise ValueError('Formato de respaldo RC5 no compatible')
    procesos = copia.get('processes')
    registros = copia.get('records')
    if not isinstance(procesos, list) or not isinstance(registros, list):
        raise ValueError('El respaldo debe contener procesos y registros')
    if any(not isinstance(x, dict) for x in procesos + registros):
        raise ValueError('Los procesos y registros deben ser objetos')

    alertas = []

    def advertir(codigo, entidad, identificador=''):
        alertas.append({'codigo': codigo, 'entidad': entidad, 'id': identificador})

    def indexar(filas, entidad):
        resultado = {}
        for fila in filas:
            identificador = fila.get('id')
            clave = _clave(identificador)
            if not clave:
                advertir('id_invalido', entidad)
            elif clave in resultado:
                advertir('id_duplicado', entidad, identificador)
            else:
                resultado[clave] = fila
        return resultado

    por_proceso = indexar(procesos, 'proceso')
    por_registro = indexar(registros, 'registro')
    nombres_servicio = {}
    externos = {'rfiId': {}, 'mp': {}}
    for p in procesos:
        identificador = p.get('id') if isinstance(p.get('id'), str) else ''
        servicio = _clave(p.get('serviceKey'))
        if not servicio:
            advertir('servicio_sin_identificador', 'proceso', identificador)
        else:
            nombres_servicio.setdefault(servicio, set()).add(p['serviceKey'])
        if not isinstance(p.get('name'), str) or not p['name'].strip():
            advertir('nombre_faltante', 'proceso', identificador)
        for campo in externos:
            valor = _clave(p.get(campo))
            if valor:
                if valor in externos[campo]:
                    advertir('id_externo_duplicado_' + campo, 'proceso', identificador)
                else:
                    externos[campo][valor] = identificador
        sucesor = _clave(p.get('successor'))
        if sucesor:
            destino = por_proceso.get(sucesor)
            if not destino:
                advertir('sucesor_inexistente', 'proceso', identificador)
            elif sucesor == _clave(identificador):
                advertir('sucesor_es_el_mismo', 'proceso', identificador)
            elif not servicio or servicio != _clave(destino.get('serviceKey')):
                advertir('sucesor_servicio_distinto_o_ausente', 'proceso', identificador)
        if any(p.get(campo) not in (None, '', 0, '0') for campo in ('contractAmount', 'contractStart', 'endDate')):
            if not _fecha_valida(p.get('contractStart')) or not _fecha_valida(p.get('endDate')):
                advertir('contrato_fechas_incompletas_o_invalidas', 'proceso', identificador)
            elif p['endDate'] < p['contractStart']:
                advertir('contrato_fechas_invertidas', 'proceso', identificador)
            if _importe(p.get('contractAmount')) is None:
                advertir('contrato_monto_invalido_o_ausente', 'proceso', identificador)
    for variantes in nombres_servicio.values():
        if len(variantes) > 1:
            advertir('servicio_nombre_con_variantes_requiere_validacion', 'servicio')

    # El grafo tiene como máximo un sucesor por proceso; detectar ciclos una vez.
    revisados = set()
    for clave, p in por_proceso.items():
        ruta, posiciones = [], {}
        actual = clave
        while actual and actual in por_proceso and actual not in revisados:
            if actual in posiciones:
                advertir('ciclo_continuidad', 'proceso', por_proceso[actual].get('id', ''))
                break
            posiciones[actual] = len(ruta)
            ruta.append(actual)
            actual = _clave(por_proceso[actual].get('successor'))
        revisados.update(ruta)

    totales = {tipo: {'registros': 0, 'montos_por_moneda_declarada': {}, 'excluidos': 0}
               for tipo in sorted(FINANCIEROS)}
    tipos = Counter()
    for r in registros:
        identificador = r.get('id') if isinstance(r.get('id'), str) else ''
        tipo = r.get('type') if isinstance(r.get('type'), str) else 'Sin tipo'
        tipos[tipo] += 1
        if _clave(r.get('processId')) not in por_proceso:
            advertir('registro_sin_proceso', 'registro', identificador)
        if tipo not in FINANCIEROS:
            continue
        total = totales[tipo]
        total['registros'] += 1
        monto = _importe(r.get('amount'))
        if monto is None:
            total['excluidos'] += 1
            advertir('monto_financiero_invalido', 'registro', identificador)
        else:
            moneda = r.get('currency') or r.get('moneda') or 'NO INFORMADA'
            if not isinstance(moneda, str) or not moneda.strip():
                moneda = 'NO INFORMADA'
            moneda = moneda.strip().upper()
            importes = total['montos_por_moneda_declarada']
            importes[moneda] = importes.get(moneda, 0) + monto
        if not _fecha_valida(r.get('date')):
            advertir('fecha_financiera_invalida', 'registro', identificador)
        cuota = por_registro.get(_clave(r.get('installmentId')))
        if not cuota or cuota.get('type') != 'Cuota planificada' or _clave(cuota.get('processId')) != _clave(r.get('processId')):
            advertir('cuota_ausente_o_incompatible', 'registro', identificador)
        if tipo in ORIGENES:
            origen = por_registro.get(_clave(r.get('sourceId')))
            if (not origen or origen.get('type') != ORIGENES[tipo] or
                    _clave(origen.get('processId')) != _clave(r.get('processId')) or
                    _clave(origen.get('installmentId')) != _clave(r.get('installmentId'))):
                advertir('origen_financiero_ausente_o_incompatible', 'registro', identificador)
        advertir('asignacion_a_contrato_requiere_validacion', 'registro', identificador)

    documentos = {
        'adjuntos_iniciativa': sum(bool(p.get('initiativeAttachment')) for p in procesos),
        'adjuntos_registro': sum(bool(r.get('recordAttachment')) for r in registros),
        'versiones_con_contenido': sum(bool(r.get('fileContent')) for r in registros),
    }
    planes = sum(len(p.get('pacPlanes')) for p in procesos if isinstance(p.get('pacPlanes'), dict))
    return {
        'procesos': len(procesos), 'registros': len(registros),
        'servicios_por_nombre_no_confirmados': len(nombres_servicio),
        'tipos_registro': dict(sorted(tipos.items())), 'planes_pac': planes,
        'documentos': documentos, 'finanzas_declaradas': totales,
        'alertas': alertas, 'apto_para_importar': False,
        'observacion': 'Revisión de solo lectura: los montos son declarados y no prueban pagos ni conciliación oficial.',
    }
