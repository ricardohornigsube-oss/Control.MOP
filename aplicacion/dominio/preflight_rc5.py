"""Revisión previa, sin escritura, de respaldos RC5 para el modelo objetivo.

No importa, modifica ni declara aptos datos institucionales. No devuelve
contenido de archivos ni nombres de servicios o personas en su informe.
"""
from collections import Counter, defaultdict
from datetime import date
import base64
import binascii
import json
import re

FINANCIEROS = {'Factura', 'Nota de crédito', 'Pago', 'Reverso'}
ORIGENES = {'Pago': 'Factura', 'Nota de crédito': 'Factura', 'Reverso': 'Pago'}
MAX_ENTERO_SEGURO_JS = 9007199254740991


def _contenido_documental_valido(valor, envuelto=False):
    """Comprueba la integridad estructural sin incluir contenido en el informe."""
    if envuelto:
        try:
            valor = json.loads(valor) if isinstance(valor, str) else valor
        except (ValueError, TypeError):
            return False
        if not isinstance(valor, dict) or not isinstance(valor.get('name'), str) or not valor['name'].strip():
            return False
        valor = valor.get('content')
    if not isinstance(valor, str):
        return False
    coincidencia = re.fullmatch(r'data:[^,]*;base64,([A-Za-z0-9+/=]+)', valor)
    if not coincidencia:
        return False
    try:
        return bool(base64.b64decode(coincidencia.group(1), validate=True))
    except (ValueError, binascii.Error):
        return False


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


def _validar_pac_global(copia, advertir):
    """Cuenta y valida asignaciones sin modificar la copia ni sumar años distintos."""
    if 'pacGlobal' not in copia:
        advertir('presupuesto_global_no_incluido', 'presupuesto')
        return {'incluido': False, 'asignaciones': 0, 'ajustes': 0}
    items = copia['pacGlobal']
    if not isinstance(items, list):
        advertir('presupuesto_global_formato_invalido', 'presupuesto')
        return {'incluido': True, 'asignaciones': 0, 'ajustes': 0}
    ids, claves, ajustes = set(), set(), 0
    for fila in items:
        if not isinstance(fila, dict):
            advertir('presupuesto_global_invalido', 'presupuesto')
            continue
        identificador = fila.get('id') if isinstance(fila.get('id'), str) else ''
        ano, subtitulo, inicial, cambios = fila.get('ano'), fila.get('subtitulo'), _importe(fila.get('inicial')), fila.get('ajustes')
        valido = bool(identificador.strip() and isinstance(ano, int) and not isinstance(ano, bool) and 1900 <= ano <= 2100
                      and isinstance(subtitulo, str) and subtitulo.strip() and inicial is not None
                      and isinstance(fila.get('referencia'), str) and isinstance(cambios, list))
        if not valido:
            advertir('presupuesto_global_invalido', 'presupuesto', identificador)
            continue
        clave = (ano, subtitulo.strip().casefold())
        if identificador in ids or clave in claves:
            advertir('presupuesto_global_duplicado', 'presupuesto', identificador)
        ids.add(identificador)
        claves.add(clave)
        vigente = inicial
        for cambio in cambios:
            ajustes += 1
            monto = cambio.get('monto') if isinstance(cambio, dict) else None
            if (not isinstance(cambio, dict) or not isinstance(monto, int) or isinstance(monto, bool)
                or abs(monto) > MAX_ENTERO_SEGURO_JS or not _fecha_valida(cambio.get('fecha'))
                or not isinstance(cambio.get('referencia'), str) or not isinstance(cambio.get('responsable'), str)):
                advertir('ajuste_presupuesto_global_invalido', 'presupuesto', identificador)
                continue
            vigente += monto
        if not 0 <= vigente <= MAX_ENTERO_SEGURO_JS:
            advertir('presupuesto_global_vigente_invalido', 'presupuesto', identificador)
    return {'incluido': True, 'asignaciones': len(items), 'ajustes': ajustes}


def _moneda_declarada(registro):
    moneda = registro.get('currency') or registro.get('moneda')
    if not isinstance(moneda, str):
        return ''
    moneda = moneda.strip().upper()
    return moneda if len(moneda) == 3 and moneda.isascii() and moneda.isalpha() else ''


def _control_acumulado(registros, por_registro, por_proceso, advertir, ids_duplicados):
    """Control conservador: no concluye sobre cadenas con datos incompletos."""
    if ids_duplicados:
        return {'estado':'no_evaluado_ids_invalidos', 'facturas_revisadas':0,
                'facturas_incompletas':0, 'cadenas_no_asociadas':0}
    grupos = {}
    for registro in registros:
        if registro.get('type') != 'Factura':
            continue
        clave = _clave(registro.get('id'))
        cuota = por_registro.get(_clave(registro.get('installmentId')))
        completo = bool(_fecha_valida(registro.get('date')) and _importe(registro.get('amount')) is not None
                        and _moneda_declarada(registro) and cuota and cuota.get('type') == 'Cuota planificada'
                        and _clave(registro.get('processId')) in por_proceso
                        and _clave(cuota.get('processId')) == _clave(registro.get('processId')))
        grupos[clave] = {'factura':registro, 'completo':completo,
                         'dias':defaultdict(lambda:[0, 0]), 'reversos':defaultdict(int)}
    cadenas_no_asociadas = 0
    for movimiento in registros:
        tipo = movimiento.get('type')
        if tipo not in ('Pago', 'Nota de crédito', 'Reverso'):
            continue
        origen = por_registro.get(_clave(movimiento.get('sourceId')))
        factura = origen if tipo != 'Reverso' else (
            por_registro.get(_clave(origen.get('sourceId'))) if origen and origen.get('type') == 'Pago' else None)
        grupo = grupos.get(_clave(factura.get('id'))) if factura and factura.get('type') == 'Factura' else None
        if not grupo:
            cadenas_no_asociadas += 1
            continue
        monto = _importe(movimiento.get('amount'))
        fecha = movimiento.get('date')
        moneda = _moneda_declarada(movimiento)
        origen_fecha = origen.get('date') if origen else None
        valido = bool(origen and origen.get('type') == ORIGENES[tipo] and
                      _clave(origen.get('processId')) == _clave(movimiento.get('processId')) and
                      _clave(origen.get('installmentId')) == _clave(movimiento.get('installmentId')) and
                      _clave(factura.get('processId')) == _clave(movimiento.get('processId')) and
                      _clave(factura.get('installmentId')) == _clave(movimiento.get('installmentId')) and
                      _clave(movimiento.get('installmentId')) and monto is not None and
                      _fecha_valida(fecha) and _fecha_valida(origen_fecha) and fecha >= origen_fecha and
                      moneda and moneda == _moneda_declarada(factura) and
                      (tipo != 'Reverso' or (_moneda_declarada(origen) == moneda and
                       _importe(origen.get('amount')) is not None)))
        if not valido:
            grupo['completo'] = False
            advertir('cadena_financiera_incompleta_para_acumulados', 'registro',
                     movimiento.get('id') if isinstance(movimiento.get('id'), str) else '')
            continue
        if tipo == 'Pago':
            grupo['dias'][fecha][0] += monto
        elif tipo == 'Nota de crédito':
            grupo['dias'][fecha][1] += monto
        else:
            grupo['dias'][fecha][0] -= monto
            grupo['reversos'][_clave(origen.get('id'))] += monto
    revisadas = incompletas = 0
    for grupo in grupos.values():
        factura = grupo['factura']
        identificador = factura.get('id', '')
        if not grupo['completo']:
            incompletas += 1
            advertir('factura_incompleta_para_acumulados', 'registro', identificador)
            continue
        revisadas += 1
        for pago_id, monto in grupo['reversos'].items():
            if monto > _importe(por_registro[pago_id].get('amount')):
                advertir('reversos_exceden_pago', 'registro', por_registro[pago_id].get('id', ''))
        pagado = credito = 0
        for fecha in sorted(grupo['dias']):
            pagado += grupo['dias'][fecha][0]
            credito += grupo['dias'][fecha][1]
            if credito > _importe(factura.get('amount')):
                advertir('creditos_exceden_factura', 'registro', identificador)
                break
            if pagado < 0 or pagado > _importe(factura.get('amount')) - credito:
                advertir('pago_neto_excede_factura', 'registro', identificador)
                break
    return {'estado':'parcial' if incompletas or cadenas_no_asociadas else 'evaluado',
            'facturas_revisadas':revisadas, 'facturas_incompletas':incompletas,
            'cadenas_no_asociadas':cadenas_no_asociadas}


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
    ids_registro_invalidos = any(x['entidad'] == 'registro' and x['codigo'] in ('id_invalido','id_duplicado') for x in alertas)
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
    for fila, campo, entidad, envuelto in (
        *((p, 'initiativeAttachment', 'proceso', True) for p in procesos),
        *((r, 'recordAttachment', 'registro', True) for r in registros),
        *((r, 'fileContent', 'registro', False) for r in registros),
    ):
        valor = fila.get(campo)
        if valor and not _contenido_documental_valido(valor, envuelto):
            advertir('documento_con_contenido_invalido', entidad, fila.get('id') if isinstance(fila.get('id'), str) else '')
    planes = sum(len(p.get('pacPlanes')) for p in procesos if isinstance(p.get('pacPlanes'), dict))
    pac_global = _validar_pac_global(copia, advertir)
    acumulados = _control_acumulado(registros, por_registro, por_proceso, advertir, ids_registro_invalidos)
    return {
        'procesos': len(procesos), 'registros': len(registros),
        'servicios_por_nombre_no_confirmados': len(nombres_servicio),
        'tipos_registro': dict(sorted(tipos.items())), 'planes_pac': planes, 'presupuesto_global': pac_global,
        'documentos': documentos, 'finanzas_declaradas': totales, 'control_acumulado': acumulados,
        'alertas': alertas, 'apto_para_importar': False,
        'observacion': 'Revisión de solo lectura: los montos son declarados y no prueban pagos ni conciliación oficial.',
    }
